import source from './data/order.json' with { type: 'json' }

export type Line = (typeof source.items)[number]
export type Order = typeof source
export type Filter = 'all' | 'matched' | 'pending'

export function isMatched(item: Line) {
  return item.status === 'matched' && item.unitPriceKopecks !== null && item.lineTotalKopecks !== null
}

export function totals(lines: Line[]) {
  const priced = lines.filter(isMatched)
  return {
    count: lines.length,
    matched: priced.length,
    pending: lines.length - priced.length,
    kopecks: priced.length ? priced.reduce((sum, line) => sum + (line.lineTotalKopecks ?? 0), 0) : null,
  }
}

export function validate(data: Order) {
  if (new Set(data.items.map((line) => line.id)).size !== data.items.length)
    throw Error('Повтор позиции')
  for (const line of data.items) {
    const { quantity, unitPriceKopecks: price, lineTotalKopecks: sum } = line
    const incomplete =
      line.status === 'pending' &&
      [price, sum, line.supplierName, line.supplierSku, line.shippingEta].every(
        (field) => field === null,
      )
    const complete =
      isMatched(line) &&
      price !== null &&
      Number.isSafeInteger(price) &&
      price >= 0 &&
      Number.isSafeInteger(sum) &&
      quantity * price === sum &&
      line.supplierName &&
      line.supplierSku
    if (!Number.isSafeInteger(quantity) || quantity < 1 || (!incomplete && !complete))
      throw Error('Ошибка позиции ' + line.id)
  }
  const summary = totals(data.items)
  if (
    summary.count !== data.totalCount ||
    summary.matched !== data.processedCount ||
    summary.kopecks !== data.totalKopecks
  )
    throw Error('Итог не совпадает с заявкой')
  if (
    data.currency !== 'RUB' ||
    data.paymentStatus !== 'unpaid' ||
    !data.invoice.isTraining ||
    !data.payer.isFictional
  )
    throw Error('Ожидается учебная заявка')
  return { ...data, paymentStatus: 'unpaid' as const }
}

export const order = validate(source)
export const invoicePath = './materials/' + order.invoice.filename

const integer = new Intl.NumberFormat('ru-RU')
const cents = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export function money(value: number | null) {
  if (value === null) return '—'
  return (value % 100 ? cents : integer).format(value / 100) + '\u00a0₽'
}

export function plural(count: number, one: string, few: string, many: string) {
  if (count % 100 >= 11 && count % 100 <= 14) return many
  if (count % 10 === 1) return one
  return count % 10 >= 2 && count % 10 <= 4 ? few : many
}

export function eta(value: string | null) {
  if (!value) return null
  return value
    .replace(/(\d)-(\d)/g, '$1–$2')
    .replace(/ рабочих (дня|дней)/, ' раб. $1')
    .replace(' после оплаты', '')
}
function normalized(s: string) {
  return s
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^a-zа-я0-9]+/g, ' ')
    .trim()
}
export function selectLines(lines: Line[], filter: Filter, query: string) {
  const words = normalized(query).split(' ')
  return lines.filter((line) => {
    if (filter !== 'all' && filter !== line.status) return false
    const text = normalized(
      [line.clientName, line.supplierName, line.supplierSku].filter(Boolean).join(' '),
    )
    return words.every((w) => text.includes(w))
  })
}

export const steps = ['Заявка принята', 'Подбор товаров', 'Согласование', 'Подготовка', 'Отгрузка']
type StageInfo = {
  name: string
  step: number
  title: string
  text: string
  payment: 'not-issued' | 'unpaid' | 'paid'
}
export const scenarios = {
  received: {
    name: 'Заявка принята',
    step: 0,
    title: 'Заявку получили',
    text: 'Проверяем список товаров. Дальше подберём предложения поставщиков. От вас пока ничего не требуется.',
    payment: 'not-issued',
  },
  matching: {
    name: 'Подбор товаров',
    step: 1,
    title: 'Подбираем товары',
    text: 'Уточняем цену и срок отгрузки последней позиции. От вас пока ничего не требуется.',
    payment: order.paymentStatus,
  },
  review: {
    name: 'Согласование',
    step: 2,
    title: 'Проверьте предложение',
    text: 'Для тройника DN160/110 пока нет предложения. Вы можете согласовать поставку остальных девяти позиций.',
    payment: 'unpaid',
  },
  agreed: {
    name: 'Согласовано, ждём оплаты',
    step: 2,
    title: 'Предложение согласовано',
    text: 'Ждём оплату за девять позиций, чтобы начать сборку. В демо следующий этап можно выбрать в меню сценариев.',
    payment: 'unpaid',
  },
  preparing: {
    name: 'Подготовка к отгрузке',
    step: 3,
    title: 'Готовим к отгрузке',
    text: 'Оплату получили. Комплектуем девять позиций по срокам поставщиков. От вас ничего не требуется.',
    payment: 'paid',
  },
  shipped: {
    name: 'Товары отгружены',
    step: 4,
    title: 'Товары отгружены',
    text: 'Все девять согласованных позиций переданы в доставку. Обработка заявки завершена.',
    payment: 'paid',
  },
} as const satisfies Record<string, StageInfo>
export type Stage = keyof typeof scenarios
export const stages = Object.keys(scenarios) as Stage[]
export const isStage = (s: string): s is Stage => Object.hasOwn(scenarios, s)
export const defaultStage: Stage = 'matching'
export function scenario(stage: Stage) {
  const current = scenarios[stage]
  const lines =
    stage === 'received'
      ? order.items.map((row): Line => ({
          ...row,
          status: 'pending',
          supplierName: null,
          supplierSku: null,
          unitPriceKopecks: null,
          lineTotalKopecks: null,
          shippingEta: null,
        }))
      : order.items
  const hasInvoice = current.payment !== 'not-issued'
  const decided = stage === 'agreed' || stage === 'preparing' || stage === 'shipped'
  const pendingLabel =
    stage === 'received'
      ? 'В очереди'
      : decided
        ? 'Вне поставки'
        : stage === 'review'
          ? 'Без предложения'
          : 'В подборе'
  const paymentLabel =
    current.payment === 'paid'
      ? 'Оплачен'
      : current.payment === 'unpaid'
        ? 'Не оплачен'
        : 'Не выставлен'
  // Между согласованием и сборкой обработка ждёт оплаты.
  const shortLabels = ['Принята', 'Подбор', decided ? 'Одобрено' : 'Проверка', 'Сборка', 'Отгрузка']
  const progress = steps.map((label, i) => {
    const done = i < current.step || stage === 'shipped' || (i === 2 && decided)
    const active = !done && i === current.step
    return { label, short: shortLabels[i], done, active }
  })
  return {
    ...current,
    stage,
    progress,
    lines,
    ...totals(lines),
    hasInvoice,
    decided,
    pendingLabel,
    paymentLabel,
  }
}
export type Snapshot = ReturnType<typeof scenario>

export const productIcons: Record<number, string> = {
  1: 'pipe',
  2: 'short-pipe',
  3: 'bend',
  4: 'elbow',
  5: 'wye',
  6: 'socket',
  7: 'cap',
  8: 'large-pipe',
  9: 'valve',
  10: 'branch',
}
export function lineImage(line: Line) {
  return './images/' + productIcons[line.id] + '.png'
}

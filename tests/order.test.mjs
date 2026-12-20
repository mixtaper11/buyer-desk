import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import {
  order,
  scenario,
  isStage,
  validate,
  totals,
  selectLines,
  invoicePath,
  money,
  eta,
  plural,
} from '../src/order.ts'

test('Все поля десяти позиций совпадают в JSON и CSV', () => {
  const [header, ...lines] = readFileSync(new URL('../src/data/positions.csv', import.meta.url), 'utf8')
    .trim()
    .split(/\r?\n/)
  const columns = header.split(',')
  const csvCell = (value) => {
    const s = String(value ?? '')
    return /[",\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s
  }
  assert.equal(columns.length, 10)
  assert.deepEqual(
    order.items.map((line) => columns.map((name) => csvCell(line[name])).join(',')),
    lines,
  )
})

test('У девяти оценённых позиций итог 131 786 ₽, у десятой нет цены', () => {
  assert.equal(order.number, '853933')
  assert.equal(order.paymentStatus, 'unpaid')
  assert.deepEqual(totals(order.items), { count: 10, matched: 9, pending: 1, kopecks: 13178600 })
  const [pending] = selectLines(order.items, 'pending', '')
  assert.equal(pending.id, 10)
  assert.equal(pending.quantity, 4)
  assert.equal(pending.unitPriceKopecks, null)
  assert.equal(totals([pending]).kopecks, null)
  assert.equal(totals([]).kopecks, null)
})

test('Проверка отклоняет дубли, ошибку в копейках, некорректное количество и фиктивную цену', () => {
  for (const change of [
    (data) => (data.items[1].id = 1),
    (data) => data.items[0].lineTotalKopecks++,
    (data) => (data.items[1].quantity = -1),
    (data) => (data.items[3].unitPriceKopecks = null),
    (data) => (data.items[9].unitPriceKopecks = 0),
    (data) => data.totalKopecks++,
    (data) => (data.payer.isFictional = false),
    (data) => (data.invoice.isTraining = false),
  ]) {
    const data = structuredClone(order)
    change(data)
    assert.throws(() => validate(data))
  }
})

test('Ноль, копейки и отсутствие цены отображаются по-разному', () => {
  const text = (v) => money(v).replace(/\s/g, ' ')
  assert.equal(text(null), '—')
  assert.equal(text(0), '0 ₽')
  assert.equal(text(230190), '2 301,90 ₽')
  assert.equal(text(13178600), '131 786 ₽')
  assert.equal(eta(null), null)
  assert.equal(eta('5-7 рабочих дней после оплаты'), '5–7 раб. дней')
  assert.deepEqual(
    [1, 4, 11, 21, 32, 115].map((n) => plural(n, 'позиция', 'позиции', 'позиций')),
    ['позиция', 'позиции', 'позиций', 'позиция', 'позиции', 'позиций'],
  )
})

test('Поиск по наименованиям обеих сторон и артикулу совмещается с фильтром', () => {
  const ids = (query, filter = 'all') => selectLines(order.items, filter, query).map((l) => l.id)
  assert.deepEqual(ids('  ду110  НПВХ '), [1, 2])
  assert.deepEqual(ids('Sinikon'), [1])
  assert.deepEqual(ids('demo-008'), [8])
  assert.deepEqual(ids('160 110 тройник', 'pending'), [10])
  assert.deepEqual(ids('тройник', 'matched'), [5])
  assert.deepEqual(ids('нет такого артикула'), [])
})

test('Демо не меняет исходные данные. Оплата и обработка независимы', () => {
  const before = structuredClone(order)
  const received = scenario('received')
  assert.equal(received.hasInvoice, false)
  assert.equal(received.kopecks, null)
  assert.equal(received.pending, 10)
  assert.ok(received.lines.every((l) => l.supplierName === null && l.lineTotalKopecks === null))
  assert.equal(scenario('matching').pending, 1)
  assert.equal(scenario('review').progress[2].active, true)
  const agreed = scenario('agreed')
  assert.equal(agreed.payment, 'unpaid')
  assert.equal(agreed.progress[2].done, true)
  assert.equal(agreed.progress[3].active, false)
  assert.equal(scenario('preparing').payment, 'paid')
  assert.equal(scenario('preparing').progress[3].active, true)
  assert.ok(scenario('shipped').progress.every((step) => step.done))
  assert.deepEqual(order, before)
  assert.equal(isStage('constructor'), false)
  assert.equal(isStage('review'), true)
})

test('В сборку передаётся исходный учебный PDF без изменений', () => {
  const file = readFileSync(new URL('../public/' + invoicePath, import.meta.url))
  assert.equal(
    createHash('sha256').update(file).digest('hex'),
    '2ef1a0789df8505bd1e3615409a79b0af3f1978f07ba7931021730a383d8c7fd',
  )
})

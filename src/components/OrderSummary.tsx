import { ArrowRight, Check, ChevronRight, Download, Eye, FileClock, History, Info } from 'lucide-react'
import { eta, invoicePath, money, order, type Snapshot } from '../order'

export function Payment({ state }: { state: Snapshot }) {
  return (
    <span className={'payment ' + state.payment}>
      <i />
      {state.paymentLabel}
    </span>
  )
}
export function InvoiceButtons({
  preview,
  notify,
}: {
  preview?: () => void
  notify: (msg: string) => void
}) {
  return (
    <div className="invoice-buttons">
      <a
        className="btn primary"
        href={invoicePath}
        download={order.invoice.filename}
        onClick={() => notify('Скачивание учебного PDF запрошено')}
      >
        <Download size={19} />
        Скачать счёт<span className="format">PDF</span>
      </a>
      {preview && (
        <button
          className="btn border square"
          type="button"
          onClick={preview}
          aria-label="Посмотреть счёт"
          title="Посмотреть счёт"
        >
          <Eye />
        </button>
      )}
    </div>
  )
}
export function Amount({
  state,
  preview,
  notify,
}: {
  state: Snapshot
  preview: () => void
  notify: (msg: string) => void
}) {
  return (
    <section className="card amount" aria-label="Счёт и оплата">
      <div className="spread">
        <h2>Сумма по счёту</h2>
        <Payment state={state} />
      </div>
      {state.hasInvoice ? (
        <>
          <strong className="amount-value">{money(state.kopecks)}</strong>
          <p>
            {state.decided
              ? 'Счёт включает 9 согласованных позиций. Десятая не входит в поставку.'
              : state.stage === 'review'
                ? 'В счёте 9 позиций. Проверьте сумму перед согласованием.'
                : 'За 9 из 10 позиций. После подбора последней сумма может измениться.'}
          </p>
          <InvoiceButtons preview={preview} notify={notify} />
        </>
      ) : (
        <>
          <div className="no-invoice">
            <FileClock />
            <strong>Счёт готовится</strong>
          </div>
          <p>Покажем сумму и добавим PDF, когда поставщики подтвердят цены.</p>
        </>
      )}
    </section>
  )
}

export function ProcessingSteps({ state }: { state: Snapshot }) {
  return (
    <ol className="steps" aria-label="Ход обработки заявки">
      {state.progress.map(({ label, short, done, active }, i) => {
        return (
          <li
            key={label}
            className={done ? 'done' : active ? 'now' : ''}
            aria-current={active ? 'step' : undefined}
          >
            <span className="marker">{done ? <Check size={14} strokeWidth={3.1} /> : <i />}</span>
            <span className="stage-label">
              <span className="sr">{done ? 'Завершено. ' : active ? 'Сейчас. ' : 'Впереди. '}</span>
              <span className="step-full">{i === 2 && state.decided ? 'Согласовано' : label}</span>
              <span className="step-short">{short}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

type StatusProps = {
  state: Snapshot
  showPending: () => void
  showHistory: () => void
  showApproval: () => void
  showScenarios: () => void
}
export function Processing({
  state,
  showPending,
  showHistory,
  showApproval,
  showScenarios,
}: StatusProps) {
  return (
    <section className="card processing" aria-label="Обработка заявки">
      <div className="illustration" aria-hidden="true">
        <img src="./images/parcel.svg" alt="" width="304" height="210" />
      </div>
      <div className="processing-copy">
        <div className="status-heading">
          <h2>{state.title}</h2>
          {state.stage === 'matching' && (
            <span className="progress-count">
              {state.matched} из {state.count}
            </span>
          )}
        </div>
        <p>{state.text}</p>
        {state.stage === 'matching' ? (
          <button className="text-link" onClick={showPending}>
            Показать позицию <ArrowRight />
          </button>
        ) : state.stage === 'review' ? (
          <button className="text-link" onClick={showApproval}>
            Согласовать 9 позиций <ChevronRight />
          </button>
        ) : state.stage === 'agreed' ? (
          <button className="text-link" onClick={showScenarios}>
            Открыть сценарии <ChevronRight />
          </button>
        ) : (
          <button className="text-link" onClick={showHistory}>
            Этапы заявки <ArrowRight />
          </button>
        )}
      </div>
      <ProcessingSteps state={state} />
    </section>
  )
}
export function HistoryView({ state }: { state: Snapshot }) {
  const descriptions = [
    'Все 10 позиций переданы в обработку.',
    state.stage === 'received'
      ? 'Поставщики уточнят наличие, цены и сроки.'
      : state.stage === 'matching'
        ? 'Есть 9 предложений. Для тройника DN160/110 ещё уточняем цену и срок.'
        : 'Получены предложения для 9 из 10 позиций.',
    state.decided
      ? 'Покупатель согласовал 9 позиций. Тройник DN160/110 не входит в поставку.'
      : 'Покупатель проверяет предложение и выбирает, согласовать ли доступные товары.',
    state.payment === 'paid'
      ? 'Оплата получена. Заказ передан на сборку.'
      : 'Начнём сборку после поступления оплаты.',
    state.stage === 'shipped'
      ? 'Все согласованные позиции отгружены.'
      : 'Поставщики передадут товары в доставку по мере готовности.',
  ]
  return (
    <>
      <div className="history-list">
        {state.progress.map(({ label, done, active }, i) => {
          return (
            <div key={label} className={done ? 'done' : active ? 'now' : ''}>
              <span className="marker">{done ? <Check size={14} strokeWidth={3} /> : <i />}</span>
              <div>
                <h3>{label}</h3>
                <p>{descriptions[i]}</p>
              </div>
            </div>
          )
        })}
      </div>
      <div className="notice">
        <Info />
        <span>Этапы отражают обработку заявки. Статус оплаты указан отдельно в карточке счёта.</span>
      </div>
    </>
  )
}
export function Shipping({ value }: { value: string | null }) {
  if (!value)
    return (
      <span className="dash" aria-label="Срок пока неизвестен">
        —
      </span>
    )
  return (
    <span className="eta" title={value}>
      <span>{eta(value)}</span>
      {value.includes('после оплаты') && <small>после оплаты</small>}
    </span>
  )
}
export function HistoryButton({ open }: { open: () => void }) {
  return (
    <button className="btn subtle history-button" onClick={open} aria-label="История заявки">
      <History size={17} />
      <span>История заявки</span>
    </button>
  )
}

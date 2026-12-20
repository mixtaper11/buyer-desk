import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Building2, Check, ChevronRight, Copy, ExternalLink, Info, RotateCcw, X } from 'lucide-react'
import {
  defaultStage,
  invoicePath,
  money,
  order,
  scenarios,
  stages,
  type Snapshot,
  type Stage,
} from '../order'
import { InvoiceButtons } from './OrderSummary'

export function Modal({
  title,
  children,
  dismiss,
  big = false,
}: {
  title: string
  children: ReactNode
  dismiss: () => void
  big?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      aria-labelledby="modal-heading"
      ref={ref}
      className={big ? 'large-modal' : ''}
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss()
      }}
    >
      <div className="dialog-inner">
        <div className="spread dialog-head">
          <h2 id="modal-heading">{title}</h2>
          <button className="close" aria-label="Закрыть" onClick={dismiss}>
            <X size={21} />
          </button>
        </div>
        <div className="dialog-content">{children}</div>
      </div>
    </dialog>
  )
}

export function Profile({ copy }: { copy: (text: string, message: string) => void }) {
  const p = order.payer
  const fields = [
    ['ИНН', p.inn],
    ['КПП', p.kpp],
    ['Адрес', p.address],
    ['Электронная почта', p.email],
  ]
  const text = [p.name, ...fields.map(([label, field]) => label + ' ' + field)].join('\n')
  return (
    <>
      <div className="company">
        <span>
          <Building2 />
        </span>
        <div>
          <h3>{p.name}</h3>
          <p>Покупатель и плательщик</p>
        </div>
      </div>
      <dl className="data-list">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="notice">
        <Info size={18} />
        {p.note}
      </p>
      <button className="btn border copy-company" onClick={() => copy(text, 'Реквизиты скопированы')}>
        <Copy size={17} />
        Скопировать реквизиты
      </button>
    </>
  )
}

export function Scenarios({ current, select }: { current: Stage; select: (s: Stage) => void }) {
  const hints: Record<Stage, string> = {
    received: '10 позиций в очереди · счёта ещё нет',
    matching: '9 из 10 подобраны · счёт не оплачен',
    review: 'Покупателю нужно проверить предложение',
    agreed: 'Состав поставки согласован · счёт не оплачен',
    preparing: 'Счёт оплачен · идёт сборка',
    shipped: '9 позиций отгружены · счёт оплачен',
  }
  return (
    <>
      <p className="intro">
        Выберите состояние заявки. Это учебные примеры, действия не отправляются поставщику.
      </p>
      <div className="scenario-list">
        {stages.map((s, i) => (
          <button key={s} onClick={() => select(s)} aria-pressed={current === s}>
            <span className="scenario-idx">{i + 1}</span>
            <span>
              <strong>{scenarios[s].name}</strong>
              <small>{hints[s]}</small>
            </span>
            {current === s ? <Check /> : <ChevronRight />}
          </button>
        ))}
      </div>
      <button className="text-link start-over" onClick={() => select(defaultStage)}>
        <RotateCcw />К исходной заявке
      </button>
    </>
  )
}

export function Approval({
  state,
  approve,
  cancel,
}: {
  state: Snapshot
  approve: () => void
  cancel: () => void
}) {
  return (
    <>
      <p className="intro">Подтвердите состав поставки по счёту № {order.invoice.number}.</p>
      <dl className="data-list">
        <div>
          <dt>Подобрано</dt>
          <dd>
            {state.matched} из {state.count} позиций
          </dd>
        </div>
        <div>
          <dt>Сумма по счёту</dt>
          <dd>{money(state.kopecks)}</dd>
        </div>
      </dl>
      <div className="notice">
        <Info size={18} />
        <span>
          Тройник DN160/110 45° (4 шт.) в поставку не войдёт. Это демонстрация, реальный заказ не
          создаётся.
        </span>
      </div>
      <div className="confirm-buttons">
        <button className="btn border" onClick={cancel}>
          Назад
        </button>
        <button className="btn primary" onClick={approve}>
          Подтвердить в демо
        </button>
      </div>
    </>
  )
}
export function Preview({ notify, state }: { notify: (s: string) => void; state: Snapshot }) {
  return (
    <div className="preview">
      <div className="pdf-controls">
        <a className="text-link" href={invoicePath} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={16} />
          Открыть PDF
        </a>
        <InvoiceButtons notify={notify} />
      </div>
      <p className="preview-note">
        Учебный документ. Не предназначен для оплаты.
        {state.payment === 'paid' && ' В PDF зафиксировано состояние на момент выставления.'}
      </p>
      <div className="paper">
        <img
          src="./materials/invoice-preview.png"
          alt={
            'Счёт № ' +
            order.invoice.number +
            ' на сумму ' +
            money(state.kopecks) +
            '. Девять подобранных позиций. Тройник DN160/110 исключён.'
          }
          width="1104"
          height="1560"
        />
      </div>
    </div>
  )
}

import {
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Files,
  FileText,
  Info,
  Package,
  SlidersHorizontal,
} from 'lucide-react'
import { defaultStage, money, order, type Snapshot } from '../order'
import { InvoiceButtons, Payment } from './OrderSummary'

export type Page = 'request' | 'documents' | 'orders'
export function currentPage(): Page {
  const id = window.location.hash.slice(1)
  return id === 'documents' || id === 'orders' ? id : 'request'
}
type HeaderProps = { page: Page; state: Snapshot; showPayer: () => void; showScenarios: () => void }
export function Header({ page, state, showPayer, showScenarios }: HeaderProps) {
  return (
    <header className="site-head">
      <div className="wrap header-inner">
        <a className="brand" href="#request" aria-label="Гектор. Открыть заявку">
          <img src="./mark.svg" width="34" height="36" alt="" />
          Гектор
        </a>
        <nav aria-label="Кабинет покупателя">
          <a
            href="#orders"
            aria-current={page === 'orders' ? 'page' : page === 'request' ? 'true' : undefined}
          >
            <ClipboardList />
            Заявки
          </a>
          <a href="#documents" aria-current={page === 'documents' ? 'page' : undefined}>
            <Files />
            Документы
          </a>
        </nav>
        <div className="head-end">
          <button
            className={'demo-btn ' + (state.stage === defaultStage ? '' : 'altered')}
            aria-haspopup="dialog"
            onClick={showScenarios}
          >
            <SlidersHorizontal />
            <span>Сценарии демо</span>
            <ChevronDown size={15} />
          </button>
          <span className="divider" />
          <button
            className="account"
            title="Реквизиты покупателя"
            aria-haspopup="dialog"
            onClick={showPayer}
          >
            <span className="company-icon">
              <Building2 size={20} />
            </span>
            <span className="buyer">
              {order.payer.name} <small>Реквизиты покупателя</small>
            </span>
            <ChevronDown size={16} />
          </button>
        </div>
      </div>
    </header>
  )
}

export function AllOrders({ state }: { state: Snapshot }) {
  return (
    <div className="subpage">
      <h1>Мои заявки</h1>
      <a className="card request-link" href="#request">
        <span className="company-icon">
          <Package />
        </span>
        <div className="request-number">
          <h2>Заявка №{order.number}</h2>
          <p>{order.payer.name}</p>
        </div>
        <div className="request-status">
          <strong>{state.title}</strong>
          <p>
            {state.matched} из {state.count} позиций подобрано
          </p>
        </div>
        <div className="request-sum">
          <strong>{money(state.kopecks)}</strong>
          <Payment state={state} />
        </div>
        <ChevronRight className="end-icon" />
      </a>
    </div>
  )
}

export function Documents({
  state,
  preview,
  notify,
}: {
  state: Snapshot
  preview: () => void
  notify: (msg: string) => void
}) {
  return (
    <div className="subpage">
      <h1>Документы</h1>
      <section className="card doc-card">
        <span className="company-icon">
          <FileText />
        </span>
        <div className="request-number">
          <h2>{state.hasInvoice ? 'Счёт № ' + order.invoice.number : 'Счёт готовится'}</h2>
          <a href="#request" className="text-link">
            Заявка №{order.number}
            <ChevronRight />
          </a>
        </div>
        <div className="request-sum">
          <strong>{money(state.kopecks)}</strong>
          <Payment state={state} />
        </div>
        {state.hasInvoice && <InvoiceButtons preview={preview} notify={notify} />}
      </section>
      <p className="doc-info">
        <Info size={18} />
        {state.hasInvoice
          ? 'Учебный PDF, 78 КБ. В документе указаны только подобранные товары. ' +
            (state.payment === 'paid'
              ? 'Это исходный документ, выписанный до оплаты.'
              : 'Счёт не предназначен для реальной оплаты.')
          : 'Когда появятся цены, здесь можно будет скачать PDF.'}
      </p>
    </div>
  )
}

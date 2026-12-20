import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, Copy, RotateCcw, ShieldCheck } from 'lucide-react'
import { defaultStage, isStage, order, scenario, type Filter, type Line, type Stage } from './order'
import { AllOrders, currentPage, Documents, Header } from './components/Navigation'
import { Amount, HistoryButton, HistoryView, Processing } from './components/OrderSummary'
import { LineDetails, Products } from './components/Products'
import { Approval, Modal, Preview, Profile, Scenarios } from './components/Dialogs'

type Panel = 'profile' | 'scenarios' | 'history' | 'preview' | 'approval' | Line | null

function readStage() {
  const id = new URLSearchParams(location.search).get('stage') ?? ''
  return isStage(id) ? id : defaultStage
}

export function App() {
  const [page, setPage] = useState(currentPage)
  const [stage, setStage] = useState(readStage)
  const [panel, setPanel] = useState<Panel>(null)
  const [query, changeQuery] = useState('')
  const [filter, changeFilter] = useState<Filter>('all')
  const [feedback, setFeedback] = useState('')
  const resetTimer = useRef<number>(undefined)
  const section = useRef<HTMLElement>(null)
  const state = scenario(stage)
  const showPreview = () => setPanel('preview')
  const showScenarios = () => setPanel('scenarios')
  const dismiss = () => setPanel(null)
  function resetList() {
    changeFilter('all')
    changeQuery('')
  }

  useEffect(() => {
    function sync() {
      setPage(currentPage())
      setStage(readStage())
      dismiss()
      resetList()
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
      window.clearTimeout(resetTimer.current)
    }
  }, [])
  useEffect(() => {
    document.title =
      (page === 'request'
        ? 'Заявка №' + order.number
        : page === 'orders'
          ? 'Мои заявки'
          : 'Документы') + ' · Гектор'
  }, [page])
  function notify(s: string) {
    window.clearTimeout(resetTimer.current)
    setFeedback(s)
    resetTimer.current = window.setTimeout(() => setFeedback(''), 2300)
  }
  async function copy(value: string, msg: string) {
    try {
      await navigator.clipboard.writeText(value)
      notify(msg)
    } catch {
      notify('Автоматическое копирование недоступно. Выделите текст вручную.')
    }
  }
  function chooseStage(next: Stage) {
    const url = new URL(location.href)
    if (next === defaultStage) url.searchParams.delete('stage')
    else url.searchParams.set('stage', next)
    url.hash = ''
    window.history.replaceState(null, '', url)
    setPage('request')
    setStage(next)
    resetList()
    dismiss()
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  function showPending() {
    changeQuery('')
    changeFilter('pending')
    requestAnimationFrame(() => {
      section.current?.focus({ preventScroll: true })
      section.current?.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    })
  }
  const title =
    panel === null
      ? ''
      : typeof panel === 'object'
        ? 'Позиция №' + panel.id
        : {
            preview: 'Счёт № ' + order.invoice.number,
            profile: 'Реквизиты покупателя',
            scenarios: 'Сценарии демо',
            history: 'История заявки',
            approval: 'Согласование поставки',
          }[panel]
  const feedbackNode = (
    <div role="status" className={'toast' + (feedback ? ' visible' : '')}>
      {feedback}
    </div>
  )
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Перейти к содержимому
      </a>
      <Header
        state={state}
        page={page}
        showPayer={() => setPanel('profile')}
        showScenarios={showScenarios}
      />
      <main className="wrap" id="main" tabIndex={-1}>
        {stage !== defaultStage && (
          <div className="demo-strip">
            <span>Демо · {state.name}</span>
            <button className="text-link" onClick={() => chooseStage(defaultStage)}>
              <RotateCcw />К исходной заявке
            </button>
          </div>
        )}
        {page === 'request' ? (
          <>
            <div className="page-title">
              <div className="number-copy">
                <h1>Заявка №&nbsp;{order.number}</h1>
                <button
                  className="copy"
                  aria-label="Скопировать номер заявки"
                  title="Скопировать номер заявки"
                  onClick={() => copy(order.number, 'Номер заявки скопирован')}
                >
                  <Copy />
                </button>
              </div>
              <HistoryButton open={() => setPanel('history')} />
            </div>
            <button className="mobile-payer" onClick={() => setPanel('profile')}>
              {order.payer.name}
              <ChevronRight size={14} />
            </button>
            <div className="summary">
              <Processing
                state={state}
                showPending={showPending}
                showApproval={() => setPanel('approval')}
                showHistory={() => setPanel('history')}
                showScenarios={showScenarios}
              />
              <Amount state={state} preview={showPreview} notify={notify} />
            </div>
            <Products
              section={section}
              state={state}
              filter={filter}
              changeFilter={changeFilter}
              query={query}
              changeQuery={changeQuery}
              inspect={setPanel}
            />
          </>
        ) : (
          <>
            <a className="text-link back" href="#request">
              <ArrowLeft />К заявке №{order.number}
            </a>
            {page === 'orders' ? (
              <AllOrders state={state} />
            ) : (
              <Documents state={state} preview={showPreview} notify={notify} />
            )}
          </>
        )}
      </main>
      <footer className="wrap">
        <span>
          <ShieldCheck size={17} />
          Учебные данные. Счёт не предназначен для оплаты.
        </span>
        <button onClick={showScenarios}>
          Сценарии демо <ChevronRight size={14} />
        </button>
      </footer>
      {panel ? (
        <Modal title={title} big={panel === 'preview'} dismiss={dismiss}>
          {panel === 'history' && <HistoryView state={state} />}
          {panel === 'profile' && <Profile copy={copy} />}
          {panel === 'scenarios' && <Scenarios current={stage} select={chooseStage} />}
          {panel === 'preview' && state.hasInvoice && <Preview state={state} notify={notify} />}
          {panel === 'approval' && stage === 'review' && (
            <Approval
              state={state}
              cancel={dismiss}
              approve={() => {
                chooseStage('agreed')
                notify('Демо · 9 позиций согласовано')
              }}
            />
          )}
          {typeof panel === 'object' && <LineDetails line={panel} state={state} />}
          {feedbackNode}
        </Modal>
      ) : (
        feedbackNode
      )}
    </>
  )
}

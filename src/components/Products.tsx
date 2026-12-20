import {
  ArrowDownRight,
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Info,
  Search,
  SearchX,
  X,
} from 'lucide-react'
import { useMemo, type RefObject } from 'react'
import {
  isMatched,
  lineImage,
  money,
  plural,
  selectLines,
  type Filter,
  type Line,
  type Snapshot,
} from '../order'
import { Shipping } from './OrderSummary'

type ListProps = {
  state: Snapshot
  filter: Filter
  changeFilter: (value: Filter) => void
  query: string
  changeQuery: (value: string) => void
  inspect: (line: Line) => void
  section: RefObject<HTMLElement | null>
}
export function lineNote(state: Snapshot) {
  if (state.stage === 'received') return 'Цена и срок появятся после подбора'
  if (state.decided) return 'Не входит в согласованную поставку'
  if (state.stage === 'review') return 'Не входит в предложение'
  return 'Уточняем цену и срок отгрузки'
}

function Product({
  state,
  line,
  inspect,
}: {
  state: Snapshot
  line: Line
  inspect: ListProps['inspect']
}) {
  const matched = isMatched(line)
  return (
    <tr className={matched ? '' : 'pending-row'} onClick={() => inspect(line)}>
      <td className="orig">
        <div className="product">
          <span className="thumb">
            <img
              src={lineImage(line)}
              width="52"
              height="52"
              alt=""
              loading={line.id <= 4 ? 'eager' : 'lazy'}
            />
          </span>
          <button
            className="line-title"
            onClick={(e) => {
              e.stopPropagation()
              inspect(line)
            }}
            aria-label={'Позиция ' + line.id + '. ' + line.clientName + '. Подробнее'}
          >
            {line.clientName}
          </button>
          <ArrowRight className="join" aria-hidden="true" />
        </div>
      </td>
      <td className="proposal">
        <span className="mobile-label">
          <ArrowDownRight />
          Товар поставщика
        </span>
        {matched ? (
          <>
            <span>{line.supplierName}</span>
            <small className="sku">Арт. {line.supplierSku}</small>
          </>
        ) : (
          <>
            <span className="pending-tag">
              <Clock3 size={15} />
              {state.pendingLabel}
            </span>
            <small>{lineNote(state)}</small>
          </>
        )}
      </td>
      <td className="quantity">
        <span className="mobile-label">Кол-во</span>
        {line.quantity}&nbsp;{line.unit}
      </td>
      <td className="price">
        <span className="mobile-label">Цена за ед.</span>
        {matched ? (
          money(line.unitPriceKopecks)
        ) : (
          <span className="dash" aria-label="Нет цены">
            —
          </span>
        )}
      </td>
      <td className="line-total">
        <span className="mobile-label">Сумма</span>
        {matched ? (
          money(line.lineTotalKopecks)
        ) : (
          <span className="dash" aria-label="Нет суммы">
            —
          </span>
        )}
      </td>
      <td className="shipping">
        <span className="mobile-label">Отгрузка</span>
        <Shipping value={line.shippingEta} />
      </td>
      <td className="more">
        <ChevronRight aria-hidden="true" />
      </td>
    </tr>
  )
}

export function Products({
  state,
  filter,
  changeFilter,
  query,
  changeQuery,
  section,
  inspect,
}: ListProps) {
  const result = useMemo(() => selectLines(state.lines, filter, query), [state.lines, filter, query])
  const tabs: [Filter, string, number][] = [
    ['all', 'Все', state.count],
    ['matched', 'Подобраны', state.matched],
    ['pending', state.pendingLabel, state.pending],
  ]
  function reset() {
    changeQuery('')
    changeFilter('all')
  }
  return (
    <section aria-labelledby="positions" className="card products" ref={section} tabIndex={-1}>
      <div className="product-tools">
        <h2 id="positions">Состав заявки</h2>
        <div className="filters" role="group" aria-label="Фильтр по статусу">
          {tabs.map(([id, text, count]) => (
            <button
              type="button"
              key={id}
              onClick={() => changeFilter(id)}
              aria-pressed={id === filter}
            >
              <span>{text}</span>
              <b>{count}</b>
            </button>
          ))}
        </div>
        <div className="search">
          <Search size={18} />
          <input
            aria-label="Поиск по названию или артикулу"
            placeholder="Название или артикул"
            value={query}
            onChange={(e) => changeQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') changeQuery('')
            }}
          />
          {query && (
            <button
              aria-label="Очистить поиск"
              onClick={(event) => {
                event.currentTarget.previousElementSibling instanceof HTMLInputElement &&
                  event.currentTarget.previousElementSibling.focus()
                changeQuery('')
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
        <span className="sr" role="status">
          {result.length} {plural(result.length, 'позиция', 'позиции', 'позиций')}
        </span>
      </div>
      {result.length > 0 ? (
        <table className="product-list" aria-label="Сопоставление запрошенных и предложенных товаров">
          <colgroup>
            <col className="col-request" />
            <col className="col-offer" />
            <col className="col-count" />
            <col className="col-cost" />
            <col className="col-total" />
            <col className="col-time" />
            <col className="col-more" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Ваша заявка</th>
              <th scope="col">Товар поставщика</th>
              <th scope="col">Кол-во</th>
              <th scope="col">Цена за ед.</th>
              <th scope="col">Сумма</th>
              <th scope="col">Отгрузка</th>
              <th scope="col">
                <span className="sr">Подробности</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {result.map((line) => (
              <Product key={line.id} line={line} inspect={inspect} state={state} />
            ))}
          </tbody>
        </table>
      ) : (
        <div className="empty">
          <SearchX size={28} />
          <h3>{query.trim() ? 'Ничего не найдено' : 'В этой группе нет товаров'}</h3>
          <p>
            {query.trim()
              ? 'Проверьте название, артикул или выбранный фильтр.'
              : 'Здесь появятся товары после подбора.'}
          </p>
          <button onClick={reset} className="btn border">
            Показать все позиции
          </button>
        </div>
      )}
      <div className="table-foot">
        {(query || filter !== 'all') && (
          <button className="text-link" onClick={reset}>
            Сбросить фильтры <X size={15} />
          </button>
        )}
        {state.hasInvoice ? (
          <>
            <div className="foot-note">
              <Info size={17} />
              <span>
                В итог входят только подобранные позиции
                {query || filter !== 'all' ? ' по всей заявке' : ''}.
              </span>
            </div>
            <div className="summary-total">
              <span>Итого за {state.matched} позиций</span>
              <strong>{money(state.kopecks)}</strong>
            </div>
          </>
        ) : (
          <span>Стоимость появится после подбора товаров.</span>
        )}
      </div>
    </section>
  )
}

export function LineDetails({ line, state }: { line: Line; state: Snapshot }) {
  return (
    <div className="line-detail">
      <div className="selection">
        <div className="large-product">
          <img src={lineImage(line)} alt="" width="118" height="118" />
        </div>
        <div>
          <p>В вашей заявке</p>
          <h3>{line.clientName}</h3>
        </div>
      </div>
      {isMatched(line) ? (
        <>
          <div className="detail-selection">
            <span className="match-tag">
              <Check size={16} /> Подобрано
            </span>
            <h3>{line.supplierName}</h3>
            <small>Артикул {line.supplierSku}</small>
          </div>
        </>
      ) : (
        <div className="detail-selection">
          <span className="pending-tag">
            <Clock3 size={15} />
            {state.pendingLabel}
          </span>
          <p>{lineNote(state)}. Позиция не включена в сумму заявки.</p>
        </div>
      )}
      <dl className="data-list">
        <div>
          <dt>Количество</dt>
          <dd>
            {line.quantity} {line.unit}
          </dd>
        </div>
        <div>
          <dt>Цена за единицу</dt>
          <dd>{money(line.unitPriceKopecks)}</dd>
        </div>
        <div>
          <dt>Срок отгрузки</dt>
          <dd>{line.shippingEta?.replace(/(\d)-(\d)/g, '$1–$2') ?? 'Не указан'}</dd>
        </div>
        <div>
          <dt>Сумма по позиции</dt>
          <dd>{money(line.lineTotalKopecks)}</dd>
        </div>
      </dl>
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react'
import Logo from '../../components/Logo'
import AdminNav from '../../components/AdminNav'
import { deleteBillRequest, fetchBills } from '../../lib/api'
import { getToken } from '../../lib/auth'
import { formatBRL } from '../../lib/format'
import {
  PERIOD_KEYS,
  PERIOD_LABEL,
  rangeForPeriod,
  toDateInputValue,
  type PeriodKey,
} from '../../lib/period'
import type { Bill, PaymentMethod } from '../../types'

const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  pix: 'Pix',
  cartao: 'Cartão',
  carteira: 'Carteira digital',
}

const NO_STAFF = '__none__'

const selectClass =
  'rounded-xl border border-border bg-bg px-3 py-2 text-[13px] text-ink focus:border-accent focus:outline-none'

function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

export default function AdminOrders() {
  const token = getToken() ?? ''
  const [period, setPeriod] = useState<PeriodKey>('today')
  const [customFrom, setCustomFrom] = useState(toDateInputValue(Date.now()))
  const [customTo, setCustomTo] = useState(toDateInputValue(Date.now()))
  const [bills, setBills] = useState<Bill[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tableFilter, setTableFilter] = useState('')
  const [staffFilter, setStaffFilter] = useState('')
  const [methodFilter, setMethodFilter] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const range = useMemo(
    () => rangeForPeriod(period, customFrom, customTo),
    [period, customFrom, customTo],
  )

  useEffect(() => {
    if (!token) return
    let cancelled = false
    setBills(null)
    setError(null)
    fetchBills(token, range)
      .then((list) => {
        if (!cancelled) setBills(list)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Erro ao carregar')
      })
    return () => {
      cancelled = true
    }
  }, [token, range])

  const tables = useMemo(
    () => Array.from(new Set((bills ?? []).map((b) => b.tableNumber))).sort((a, b) => a - b),
    [bills],
  )
  const staffOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const b of bills ?? []) map.set(b.staffId ?? NO_STAFF, b.staffName ?? 'Sem garçom identificado')
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [bills])

  const filtered = useMemo(
    () =>
      (bills ?? []).filter(
        (b) =>
          (!tableFilter || b.tableNumber === Number(tableFilter)) &&
          (!staffFilter || (b.staffId ?? NO_STAFF) === staffFilter) &&
          (!methodFilter || b.paymentMethod === methodFilter),
      ),
    [bills, tableFilter, staffFilter, methodFilter],
  )
  const handleDelete = async (id: string) => {
    setDeleting(true)
    setError(null)
    try {
      await deleteBillRequest(token, id)
      setBills((prev) => (prev ? prev.filter((b) => b.id !== id) : prev))
      setExpanded(null)
      setConfirmId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível excluir o pedido.')
    } finally {
      setDeleting(false)
    }
  }

  const filteredTotal = filtered.reduce((sum, b) => sum + b.total, 0)
  const hasFilters = !!(tableFilter || staffFilter || methodFilter)

  return (
    <div className="mx-auto flex min-h-full max-w-5xl flex-col px-5 py-6 md:px-8 md:py-8">
      <AdminNav active="pedidos" />
      <header className="mb-5">
        <Logo size="sm" to={null} />
        <h1 className="mt-1.5 font-display text-xl font-semibold text-ink md:text-2xl">Pedidos</h1>
        <p className="mt-0.5 text-[12.5px] text-ink-soft">
          Contas já fechadas · {toDateInputValue(range.from)} a {toDateInputValue(range.to)}
        </p>
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {PERIOD_KEYS.map((key) => (
          <button
            key={key}
            onClick={() => setPeriod(key)}
            className={`flex min-h-9 items-center rounded-full border px-3.5 text-[12.5px] font-semibold transition ${
              period === key
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-border text-ink-soft hover:text-ink'
            }`}
          >
            {PERIOD_LABEL[key]}
          </button>
        ))}
        {period === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className={selectClass}
            />
            <span className="text-[12.5px] text-ink-soft">até</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className={selectClass}
            />
          </div>
        )}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[12.5px] font-semibold text-ink-soft">
          Mesa
          <select value={tableFilter} onChange={(e) => setTableFilter(e.target.value)} className={selectClass}>
            <option value="">Todas</option>
            {tables.map((n) => (
              <option key={n} value={n}>
                Mesa {n}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-[12.5px] font-semibold text-ink-soft">
          Atendido por
          <select value={staffFilter} onChange={(e) => setStaffFilter(e.target.value)} className={selectClass}>
            <option value="">Todos</option>
            {staffOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-[12.5px] font-semibold text-ink-soft">
          Pagamento
          <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className={selectClass}>
            <option value="">Todos</option>
            {(Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((m) => (
              <option key={m} value={m}>
                {PAYMENT_LABEL[m]}
              </option>
            ))}
          </select>
        </label>
        {hasFilters && (
          <button
            onClick={() => {
              setTableFilter('')
              setStaffFilter('')
              setMethodFilter('')
            }}
            className="text-[12.5px] font-semibold text-ink-soft underline hover:text-ink"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {error && (
        <p className="mb-4 rounded-xl bg-copper-soft px-4 py-3 text-[13px] font-medium text-copper">
          {error}
        </p>
      )}

      {!bills && !error && <p className="text-sm text-ink-soft">Carregando…</p>}

      {bills && (
        <>
          <div className="mb-3 flex items-center justify-between rounded-2xl border border-border bg-surface-alt px-4 py-3 text-[13px]">
            <span className="text-ink-soft">
              {filtered.length} {filtered.length === 1 ? 'conta' : 'contas'}
            </span>
            <span className="font-mono font-semibold text-copper">{formatBRL(filteredTotal)}</span>
          </div>

          {filtered.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-ink-soft">
              Nenhuma conta encontrada com esses filtros.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filtered.map((bill) => {
                const open = expanded === bill.id
                return (
                  <div key={bill.id} className="rounded-2xl border border-border bg-surface">
                    <button
                      onClick={() => setExpanded(open ? null : bill.id)}
                      aria-expanded={open}
                      className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left"
                    >
                      <span className="font-display text-[15px] font-semibold text-ink">
                        Mesa {bill.tableNumber}
                      </span>
                      <span className="text-[12.5px] text-ink-soft">{formatDateTime(bill.createdAt)}</span>
                      <span className="text-[12.5px] text-ink-soft">
                        {bill.staffName ?? 'Sem garçom identificado'}
                      </span>
                      <span className="rounded-full bg-surface-alt px-2.5 py-0.5 text-[11.5px] font-semibold text-ink-soft">
                        {PAYMENT_LABEL[bill.paymentMethod]}
                      </span>
                      <span className="ml-auto font-mono text-[14px] font-semibold text-copper">
                        {formatBRL(bill.total)}
                      </span>
                      {open ? <ChevronUp size={16} className="text-ink-soft" /> : <ChevronDown size={16} className="text-ink-soft" />}
                    </button>
                    {open && (
                      <div className="border-t border-border px-4 py-3 text-[13px]">
                        <p className="mb-2 font-mono text-[11px] text-ink-soft">{bill.id}</p>
                        <ul className="flex flex-col gap-1">
                          {bill.lines.map((line, i) => (
                            <li key={i} className="flex justify-between">
                              <span className="text-ink-soft">
                                {line.quantity}× {line.name}
                              </span>
                              <span className="font-mono text-ink">
                                {formatBRL(line.unitPrice * line.quantity)}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <div className="mt-3 flex flex-col gap-1 border-t border-border pt-2.5 text-ink-soft">
                          <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span className="font-mono">{formatBRL(bill.subtotal)}</span>
                          </div>
                          {bill.loyaltyDiscount > 0 && (
                            <div className="flex justify-between">
                              <span>Desconto fidelidade</span>
                              <span className="font-mono">-{formatBRL(bill.loyaltyDiscount)}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span>Gorjeta 10% {bill.tipPaid ? '(paga)' : '(não paga)'}</span>
                            <span className="font-mono">{formatBRL(bill.tipAmount)}</span>
                          </div>
                          {bill.splitCount > 1 && (
                            <div className="flex justify-between">
                              <span>Dividido em {bill.splitCount}x</span>
                              <span className="font-mono">{formatBRL(bill.perPerson)} / pessoa</span>
                            </div>
                          )}
                        </div>
                        {confirmId === bill.id ? (
                          <div className="mt-3 flex flex-col gap-2 rounded-xl border border-danger bg-danger/10 p-3">
                            <p className="text-[12.5px] font-medium text-danger">
                              Excluir o pedido da Mesa {bill.tableNumber} ({formatBRL(bill.total)})?
                              Ele sai dos relatórios e não pode ser recuperado. Pontos de fidelidade já
                              creditados não são estornados.
                            </p>
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleDelete(bill.id)}
                                disabled={deleting}
                                className="min-h-10 rounded-full bg-danger px-4 text-[12.5px] font-semibold text-white disabled:opacity-60"
                              >
                                {deleting ? 'Excluindo…' : 'Sim, excluir'}
                              </button>
                              <button
                                onClick={() => setConfirmId(null)}
                                disabled={deleting}
                                className="min-h-10 rounded-full border border-border px-4 text-[12.5px] font-semibold text-ink-soft hover:text-ink"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmId(bill.id)}
                            className="mt-3 flex min-h-10 items-center gap-1.5 rounded-full border border-border px-4 text-[12.5px] font-semibold text-ink-soft hover:border-danger hover:text-danger"
                          >
                            <Trash2 size={14} /> Excluir pedido
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}

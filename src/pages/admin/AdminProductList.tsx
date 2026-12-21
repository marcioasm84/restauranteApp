import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChefHat, Pencil, Plus, Trash2, UtensilsCrossed } from 'lucide-react'
import Logo from '../../components/Logo'
import AdminNav from '../../components/AdminNav'
import DishImage from '../../components/DishImage'
import { useMenuStore } from '../../store/useMenuStore'
import { formatBRL } from '../../lib/format'

export default function AdminProductList() {
  const items = useMenuStore((s) => s.items)
  const deleteMenuItem = useMenuStore((s) => s.deleteMenuItem)
  const setNeedsKitchenMany = useMenuStore((s) => s.setNeedsKitchenMany)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const handleDelete = (id: string) => {
    if (confirmId === id) {
      deleteMenuItem(id)
      setConfirmId(null)
    } else {
      setConfirmId(id)
    }
  }

  const categories = useMemo(
    () => Array.from(new Set(items.map((i) => i.category))).sort((a, b) => a.localeCompare(b)),
    [items],
  )
  const [categoryFilter, setCategoryFilter] = useState('')
  const [kitchenFilter, setKitchenFilter] = useState<'all' | 'kitchen' | 'direct'>('all')

  const sorted = items
    .filter((i) => !categoryFilter || i.category === categoryFilter)
    .filter(
      (i) =>
        kitchenFilter === 'all' ||
        (kitchenFilter === 'direct' ? i.needsKitchen === false : i.needsKitchen !== false),
    )
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))

  const visibleIds = sorted.map((i) => i.id)
  const selectedVisible = visibleIds.filter((id) => selected.has(id))
  const allVisibleSelected = visibleIds.length > 0 && selectedVisible.length === visibleIds.length

  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const toggleAllVisible = () =>
    setSelected((prev) => {
      const next = new Set(prev)
      for (const id of visibleIds) {
        if (allVisibleSelected) next.delete(id)
        else next.add(id)
      }
      return next
    })

  const applyKitchen = (needsKitchen: boolean) => {
    setNeedsKitchenMany(selectedVisible, needsKitchen)
    setSelected(new Set())
  }

  return (
    <div className="mx-auto flex min-h-full max-w-5xl flex-col px-5 py-6 md:px-8 md:py-8">
      <AdminNav active="cardapio" />
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Logo size="sm" to={null} />
          <h1 className="mt-1.5 font-display text-xl font-semibold text-ink md:text-2xl">
            Cardápio — Administração
          </h1>
          <p className="mt-0.5 text-[12.5px] text-ink-soft">
            {sorted.length === items.length
              ? `${items.length} ${items.length === 1 ? 'produto cadastrado' : 'produtos cadastrados'}`
              : `${sorted.length} de ${items.length} produtos`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/admin/novo"
            className="flex min-h-11 items-center gap-1.5 rounded-full bg-accent px-4 text-[13px] font-semibold text-white hover:bg-accent/90"
          >
            <Plus size={16} /> Novo produto
          </Link>
        </div>
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[12.5px] font-semibold text-ink-soft">
          Categoria
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-border bg-bg px-3 py-2 text-[13px] font-normal text-ink focus:border-accent focus:outline-none"
          >
            <option value="">Todas</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2" role="group" aria-label="Passa pela cozinha?">
          {(
            [
              ['all', 'Todos'],
              ['kitchen', 'Passa pela cozinha'],
              ['direct', 'Sem cozinha'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setKitchenFilter(key)}
              aria-pressed={kitchenFilter === key}
              className={`min-h-9 rounded-full border px-3.5 text-[12.5px] font-semibold transition ${
                kitchenFilter === key
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border text-ink-soft hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {(categoryFilter || kitchenFilter !== 'all') && (
          <button
            onClick={() => {
              setCategoryFilter('')
              setKitchenFilter('all')
            }}
            className="text-[12.5px] font-semibold text-ink-soft underline hover:text-ink"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {sorted.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface-alt px-4 py-2.5">
          <label className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleAllVisible}
              className="h-4 w-4 accent-accent"
            />
            {allVisibleSelected ? 'Desmarcar todos' : 'Selecionar todos'}
          </label>
          {selectedVisible.length > 0 && (
            <>
              <span className="text-[12.5px] text-ink-soft">
                {selectedVisible.length} {selectedVisible.length === 1 ? 'selecionado' : 'selecionados'}
              </span>
              <div className="ml-auto flex flex-wrap gap-2">
                <button
                  onClick={() => applyKitchen(true)}
                  className="flex min-h-9 items-center gap-1.5 rounded-full border border-accent px-3.5 text-[12.5px] font-semibold text-accent hover:bg-accent hover:text-white"
                >
                  <ChefHat size={14} /> Passa pela cozinha
                </button>
                <button
                  onClick={() => applyKitchen(false)}
                  className="flex min-h-9 items-center gap-1.5 rounded-full border border-copper px-3.5 text-[12.5px] font-semibold text-copper hover:bg-copper hover:text-white"
                >
                  <UtensilsCrossed size={14} /> Sem cozinha
                </button>
              </div>
            </>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {sorted.map((item) => (
          <div
            key={item.id}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3 sm:flex-row sm:items-center sm:gap-3.5"
          >
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={selected.has(item.id)}
                onChange={() => toggleOne(item.id)}
                aria-label={`Selecionar ${item.name}`}
                className="h-4 w-4 flex-none accent-accent"
              />
              <div className="h-14 w-14 flex-none overflow-hidden rounded-xl">
                <DishImage src={item.image} alt={item.name} className="h-full w-full" />
              </div>
              <div className="min-w-0 flex-1 sm:hidden">
                <span className="block truncate font-display text-[15px] font-medium text-ink">
                  {item.name}
                </span>
                <span className="mt-1 inline-block rounded-full bg-surface-alt px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-soft">
                  {item.category}
                </span>
              </div>
              <span className="ml-auto flex-none font-mono text-[13.5px] font-semibold text-copper sm:hidden">
                {formatBRL(item.price)}
              </span>
            </div>

            <p className="text-[12.5px] text-ink-soft sm:hidden">{item.description}</p>

            <div className="hidden min-w-0 flex-1 sm:block">
              <div className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 truncate font-display text-[15px] font-medium text-ink">
                  {item.name}
                </span>
                <span className="flex-none rounded-full bg-surface-alt px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-ink-soft">
                  {item.category}
                </span>
                {item.needsKitchen === false && (
                  <span className="flex-none rounded-full bg-copper-soft px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-copper">
                    Sem cozinha
                  </span>
                )}
              </div>
              <p className="truncate text-[12.5px] text-ink-soft">{item.description}</p>
            </div>

            <div className="flex items-center justify-between gap-2 sm:contents">
              <span className="hidden flex-none font-mono text-[13.5px] font-semibold text-copper sm:block">
                {formatBRL(item.price)}
              </span>
              <div className="flex flex-none items-center gap-1.5">
                <Link
                  to={`/admin/${item.id}/editar`}
                  aria-label={`Editar ${item.name}`}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-ink-soft hover:text-ink"
                >
                  <Pencil size={15} />
                </Link>
                <button
                  onClick={() => handleDelete(item.id)}
                  aria-label={`Excluir ${item.name}`}
                  className={`flex h-10 items-center justify-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition ${
                    confirmId === item.id
                      ? 'border-danger bg-danger/10 text-danger'
                      : 'border-border text-ink-soft hover:text-ink'
                  }`}
                >
                  <Trash2 size={15} />
                  {confirmId === item.id && 'Confirmar'}
                </button>
              </div>
            </div>
          </div>
        ))}

        {sorted.length === 0 && (
          <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-ink-soft">
            {items.length === 0 ? 'Nenhum produto cadastrado ainda.' : 'Nenhum produto com esses filtros.'}
          </p>
        )}
      </div>
    </div>
  )
}

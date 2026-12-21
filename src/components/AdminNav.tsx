import { Link, useNavigate } from 'react-router-dom'
import { LayoutDashboard, LogOut, Receipt, UtensilsCrossed, Users } from 'lucide-react'
import { clearToken } from '../lib/auth'

const TABS = [
  { key: 'dashboard', to: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'cardapio', to: '/admin/cardapio', label: 'Cardápio', icon: UtensilsCrossed },
  { key: 'pedidos', to: '/admin/pedidos', label: 'Pedidos', icon: Receipt },
  { key: 'equipe', to: '/admin/equipe', label: 'Equipe', icon: Users },
] as const

export type AdminTab = (typeof TABS)[number]['key']

export default function AdminNav({ active }: { active: AdminTab }) {
  const navigate = useNavigate()
  const handleLogout = () => {
    clearToken()
    navigate('/login', { replace: true })
  }

  return (
    <nav className="mb-5 flex flex-wrap items-center gap-2 border-b border-border pb-4">
      {TABS.map(({ key, to, label, icon: Icon }) => (
        <Link
          key={key}
          to={to}
          aria-current={active === key ? 'page' : undefined}
          className={`flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-[13px] font-semibold transition ${
            active === key
              ? 'border-accent bg-accent-soft text-accent'
              : 'border-border text-ink-soft hover:text-ink'
          }`}
        >
          <Icon size={15} /> {label}
        </Link>
      ))}
      <button
        onClick={handleLogout}
        className="ml-auto flex min-h-10 items-center gap-1.5 rounded-full border border-border px-4 text-[13px] font-semibold text-ink-soft hover:text-ink"
      >
        <LogOut size={15} /> Sair
      </button>
    </nav>
  )
}

import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'

const MENU = [
  { to: '/', label: 'Inicio', roles: ['admin', 'recepcionista', 'medico'], end: true },
  { to: '/agenda', label: 'Mi agenda', roles: ['medico'] },
  { to: '/citas', label: 'Citas', roles: ['admin', 'recepcionista'] },
  { to: '/pacientes', label: 'Pacientes', roles: ['admin', 'recepcionista', 'medico'] },
  { to: '/reportes', label: 'Reportes', roles: ['admin'] },
  { to: '/medicos', label: 'Médicos', roles: ['admin'] },
  { to: '/usuarios', label: 'Usuarios', roles: ['admin'] },
]

const ROL_TEXTO = { admin: 'Administrador', recepcionista: 'Recepción', medico: 'Médico' }

export default function Layout() {
  const { usuario, logout } = useAuth()
  const [abierto, setAbierto] = useState(false)
  const items = MENU.filter((m) => m.roles.includes(usuario.rol))

  const nav = (
    <nav className="flex flex-col gap-1">
      {items.map((m) => (
        <NavLink
          key={m.to}
          to={m.to}
          end={m.end}
          onClick={() => setAbierto(false)}
          className={({ isActive }) =>
            `rounded-lg px-3 py-2 text-sm font-medium ${
              isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
            }`
          }
        >
          {m.label}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white p-4 lg:flex">
        <Marca />
        <div className="mt-6 flex-1">{nav}</div>
        <Perfil usuario={usuario} onLogout={logout} />
      </aside>

      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <Marca />
        <button className="rounded-lg border border-slate-300 px-3 py-1 text-sm" onClick={() => setAbierto(!abierto)}>
          Menú
        </button>
      </header>
      {abierto && (
        <div className="border-b border-slate-200 bg-white p-4 lg:hidden">
          {nav}
          <div className="mt-4">
            <Perfil usuario={usuario} onLogout={logout} />
          </div>
        </div>
      )}

      <main className="flex-1 p-4 sm:p-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

function Marca() {
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">C+</span>
      <span className="font-semibold text-slate-900">ClinicaApp</span>
    </div>
  )
}

function Perfil({ usuario, onLogout }) {
  return (
    <div className="border-t border-slate-100 pt-4">
      <p className="truncate text-sm font-medium text-slate-800">{usuario.nombre}</p>
      <p className="text-xs text-slate-500">{ROL_TEXTO[usuario.rol]}</p>
      <button onClick={onLogout} className="mt-3 text-sm font-medium text-brand-700 hover:underline">
        Cerrar sesión
      </button>
    </div>
  )
}

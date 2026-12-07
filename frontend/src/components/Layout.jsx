import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'
import { Button } from './ui'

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

function iniciales(nombre) {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')
}

function useTema() {
  const [oscuro, setOscuro] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    document.documentElement.classList.toggle('dark', oscuro)
    localStorage.setItem('tema', oscuro ? 'oscuro' : 'claro')
  }, [oscuro])
  return [oscuro, () => setOscuro((o) => !o)]
}

export default function Layout() {
  const { usuario, logout } = useAuth()
  const [abierto, setAbierto] = useState(false)
  const [oscuro, alternarTema] = useTema()
  const items = MENU.filter((m) => m.roles.includes(usuario.rol))

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-[1200px] px-5 pt-6">
        <div className="flex h-[52px] items-center justify-between rounded-full border border-ash bg-paper px-4">
          <Marca />

          <nav className="hidden items-center gap-6 md:flex">
            {items.map((m) => (
              <NavLink key={m.to} to={m.to} end={m.end} className="text-[14px]">
                {({ isActive }) => (
                  <span className="relative inline-flex flex-col items-center">
                    <span className={isActive ? 'font-medium text-ink' : 'text-slate'}>{m.label}</span>
                    {isActive && <span className="absolute -bottom-2 h-1 w-1 rounded-full bg-signal" />}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <div className="text-right text-[13px] text-slate">
              {usuario.nombre} · {ROL_TEXTO[usuario.rol]}
            </div>
            <Avatar usuario={usuario} />
            <IconButton onClick={alternarTema} label={oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>
              {oscuro ? <IconoSol /> : <IconoLuna />}
            </IconButton>
            <IconButton onClick={logout} label="Cerrar sesión">
              <IconoSalir />
            </IconButton>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <IconButton onClick={alternarTema} label={oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>
              {oscuro ? <IconoSol /> : <IconoLuna />}
            </IconButton>
            <Button variant="ghost" size="sm" onClick={() => setAbierto(!abierto)}>
              Menú
            </Button>
          </div>
        </div>

        {abierto && (
          <div className="mt-2 rounded-card border border-ash bg-paper p-4 md:hidden">
            <nav className="flex flex-col gap-1">
              {items.map((m) => (
                <NavLink
                  key={m.to}
                  to={m.to}
                  end={m.end}
                  onClick={() => setAbierto(false)}
                  className={({ isActive }) =>
                    `rounded-full px-3 py-2 text-sm ${isActive ? 'bg-mist font-medium text-ink' : 'text-slate hover:bg-mist'}`
                  }
                >
                  {m.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-4 flex items-center justify-between border-t border-fog pt-4">
              <div className="flex items-center gap-2 text-sm text-slate">
                <Avatar usuario={usuario} />
                {usuario.nombre} · {ROL_TEXTO[usuario.rol]}
              </div>
              <Button variant="ghost" size="sm" onClick={logout}>
                <IconoSalir />
                Cerrar sesión
              </Button>
            </div>
          </div>
        )}
      </div>

      <main className="mx-auto max-w-[1200px] px-5 py-7">
        <Outlet />
      </main>
    </div>
  )
}

function Marca() {
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-signal text-sm font-bold text-paper">+</span>
      <span className="text-[15px] font-semibold text-ink">ClinicaApp</span>
    </div>
  )
}

function Avatar({ usuario }) {
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-mist text-xs font-medium text-ink">
      {iniciales(usuario.nombre)}
    </span>
  )
}

function IconButton({ onClick, label, children }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-fog text-ink hover:bg-mist"
    >
      {children}
    </button>
  )
}

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className: 'h-[18px] w-[18px]',
}

function IconoSol() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
    </svg>
  )
}

function IconoLuna() {
  return (
    <svg {...iconProps}>
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
    </svg>
  )
}

function IconoSalir() {
  return (
    <svg {...iconProps}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  )
}

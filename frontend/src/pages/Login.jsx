import { useState } from 'react'
import { useAuth } from '../auth'
import { Alert, Button, Eyebrow, Field, Input } from '../components/ui'

const DEMO = [
  ['Administrador', 'admin@clinica.com', 'Admin123!'],
  ['Recepción', 'recepcion@clinica.com', 'Recep123!'],
  ['Médico', 'medico1@clinica.com', 'Medico123!'],
]

export default function Login() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e) => {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await login(email, password)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="flex min-h-screen">
      <div className="flex w-full items-center justify-center px-6 py-10 lg:w-[55%]">
        <div className="w-full max-w-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-signal text-lg font-bold text-paper">+</span>
          <Eyebrow className="mt-6 mb-2">Acceso al sistema</Eyebrow>
          <h1 className="text-[52px] font-bold leading-[1.05] tracking-[-0.01em] text-ink">Entra a la agenda de hoy</h1>
          <p className="mt-3 text-base text-slate">Pacientes, citas e historia clínica en un solo lugar.</p>

          <form onSubmit={enviar} className="mt-8 space-y-4">
            <Alert>{error}</Alert>
            <Field label="Correo">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            </Field>
            <Field label="Contraseña">
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
            <Button className="w-full" disabled={enviando}>
              {enviando ? 'Ingresando…' : 'Ingresar'}
            </Button>
          </form>

          <div className="mt-8">
            <p className="mb-3 text-xs font-medium uppercase tracking-[0.1em] text-slate">Usuarios de demostración</p>
            <div className="flex flex-wrap gap-2">
              {DEMO.map(([rol, e, p]) => {
                const seleccionado = email === e
                return (
                  <button
                    key={e}
                    type="button"
                    onClick={() => {
                      setEmail(e)
                      setPassword(p)
                    }}
                    className={
                      seleccionado
                        ? 'rounded-full border border-action bg-ice px-3.5 py-1.5 text-sm font-medium text-indigo'
                        : 'rounded-full border border-fog px-3.5 py-1.5 text-sm text-ink hover:bg-mist'
                    }
                  >
                    {rol}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="hidden w-[45%] items-center justify-center bg-mist p-10 lg:flex">
        <VistaPreviaAgenda />
      </div>
    </div>
  )
}

function VistaPreviaAgenda() {
  return (
    <div aria-hidden="true" className="w-full max-w-md overflow-hidden rounded-card border border-fog bg-paper shadow-[0_20px_25px_-5px_rgba(0,0,0,0.05),0_8px_10px_-6px_rgba(0,0,0,0.05)]">
      <div className="flex items-center gap-1.5 border-b border-fog px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-steel" />
        <span className="h-2.5 w-2.5 rounded-full bg-steel" />
        <span className="h-2.5 w-2.5 rounded-full bg-steel" />
      </div>
      <div className="p-5">
        <div className="mb-1 h-2 w-20 rounded-full bg-fog" />
        <div className="mb-4 h-4 w-40 rounded-full bg-ink/80" />
        <div className="space-y-2.5">
          {[
            { w: 'w-full', badge: 'bg-ice' },
            { w: 'w-5/6', badge: 'bg-mist' },
            { w: 'w-full', badge: 'bg-ink' },
            { w: 'w-4/6', badge: 'bg-mist' },
          ].map((f, i) => (
            <div key={i} className="flex items-center gap-3 rounded-[6px] border border-fog p-3">
              <div className="h-8 w-8 shrink-0 rounded-full bg-mist" />
              <div className={`h-2.5 flex-1 rounded-full bg-fog ${f.w}`} />
              <div className={`h-4 w-14 shrink-0 rounded-full ${f.badge}`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

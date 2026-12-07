import { useState } from 'react'
import { useAuth } from '../auth'
import { Alert, Button, Field, Input } from '../components/ui'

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
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white">
            C+
          </span>
          <h1 className="mt-4 text-2xl font-semibold">ClinicaApp</h1>
          <p className="mt-1 text-sm text-slate-500">Pacientes, citas e historia clínica</p>
        </div>

        <form onSubmit={enviar} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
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

        <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500">
          <p className="mb-2 font-medium text-slate-600">Usuarios de demostración</p>
          {DEMO.map(([rol, e, p]) => (
            <button
              key={e}
              type="button"
              onClick={() => {
                setEmail(e)
                setPassword(p)
              }}
              className="block w-full rounded px-2 py-1 text-left hover:bg-slate-100"
            >
              <span className="font-medium text-slate-700">{rol}:</span> {e} / {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

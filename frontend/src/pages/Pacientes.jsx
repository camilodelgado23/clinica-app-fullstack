import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { Alert, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Table, Td, fmtFecha } from '../components/ui'
import { useApi } from '../hooks'

const VACIO = {
  tipo_documento: 'CC', documento: '', nombres: '', apellidos: '', fecha_nacimiento: '',
  sexo: 'F', telefono: '', email: '', direccion: '', eps: '',
}

export default function Pacientes() {
  const { usuario } = useAuth()
  const puedeEditar = usuario.rol !== 'medico'
  const [q, setQ] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [page, setPage] = useState(1)
  const [editando, setEditando] = useState(null) // null | {} (nuevo) | paciente
  const { data, error, cargando, recargar } = useApi('/pacientes', { q: busqueda, page, size: 15 })
  const paginas = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1

  return (
    <>
      <PageHeader
        eyebrow="Pacientes"
        title={data ? `${data.total} pacientes registrados` : 'Pacientes'}
        actions={puedeEditar && <Button onClick={() => setEditando({})}>Nuevo paciente</Button>}
      />
      <Card>
        <form
          className="mb-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setBusqueda(q)
          }}
        >
          <div className="relative flex-1">
            <svg
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate"
              viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" strokeLinecap="round" />
            </svg>
            <Input
              className="pl-10"
              placeholder="Buscar por documento, nombres o apellidos"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Button variant="ghost">Buscar</Button>
        </form>
        <Alert>{error}</Alert>
        {cargando ? (
          <Loading />
        ) : !data?.items.length ? (
          <Empty>No se encontraron pacientes.</Empty>
        ) : (
          <>
            <Table head={['Documento', 'Nombre', 'Nacimiento', 'Teléfono', 'EPS', '']}>
              {data.items.map((p) => (
                <tr key={p.id}>
                  <Td className="whitespace-nowrap text-slate">
                    {p.tipo_documento} {p.documento}
                  </Td>
                  <Td>
                    <Link to={`/pacientes/${p.id}`} className="font-medium text-ink hover:underline">
                      {p.nombres} {p.apellidos}
                    </Link>
                  </Td>
                  <Td className="whitespace-nowrap">{fmtFecha(p.fecha_nacimiento)}</Td>
                  <Td>{p.telefono || '—'}</Td>
                  <Td>{p.eps || '—'}</Td>
                  <Td className="text-right">
                    {puedeEditar && (
                      <Button size="sm" variant="ghost" onClick={() => setEditando(p)}>
                        Editar
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
            <div className="mt-4 flex items-center justify-between text-sm text-slate">
              <span>
                Página {page} de {paginas}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  Anterior
                </Button>
                <Button size="sm" variant="ghost" disabled={page >= paginas} onClick={() => setPage(page + 1)}>
                  Siguiente
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <PacienteForm
        paciente={editando}
        onClose={() => setEditando(null)}
        onSaved={() => {
          setEditando(null)
          recargar()
        }}
      />
    </>
  )
}

export function PacienteForm({ paciente, onClose, onSaved }) {
  const nuevo = paciente && !paciente.id
  const [form, setForm] = useState(VACIO)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [abiertoPara, setAbiertoPara] = useState(null)

  // Reinicia el formulario cada vez que se abre con otro paciente
  if (paciente !== abiertoPara) {
    setAbiertoPara(paciente)
    setForm(paciente ? { ...VACIO, ...Object.fromEntries(Object.entries(paciente).map(([k, v]) => [k, v ?? ''])) } : VACIO)
    setError('')
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    setError('')
    const body = Object.fromEntries(
      Object.entries(form)
        .filter(([k]) => k in VACIO)
        .map(([k, v]) => [k, v === '' ? null : v]),
    )
    try {
      await api(nuevo ? '/pacientes' : `/pacientes/${paciente.id}`, { method: nuevo ? 'POST' : 'PUT', body })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal open={Boolean(paciente)} title={nuevo ? 'Nuevo paciente' : 'Editar paciente'} onClose={onClose} wide>
      <form onSubmit={guardar} className="space-y-4">
        <Alert>{error}</Alert>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Tipo de documento">
            <Select value={form.tipo_documento} onChange={set('tipo_documento')}>
              <option value="CC">Cédula de ciudadanía</option>
              <option value="TI">Tarjeta de identidad</option>
              <option value="CE">Cédula de extranjería</option>
              <option value="PA">Pasaporte</option>
              <option value="RC">Registro civil</option>
            </Select>
          </Field>
          <Field label="Número de documento" className="sm:col-span-2">
            <Input value={form.documento} onChange={set('documento')} required minLength={5} />
          </Field>
          <Field label="Nombres">
            <Input value={form.nombres} onChange={set('nombres')} required />
          </Field>
          <Field label="Apellidos">
            <Input value={form.apellidos} onChange={set('apellidos')} required />
          </Field>
          <Field label="Fecha de nacimiento">
            <Input type="date" value={form.fecha_nacimiento} onChange={set('fecha_nacimiento')} required />
          </Field>
          <Field label="Sexo">
            <Select value={form.sexo} onChange={set('sexo')}>
              <option value="F">Femenino</option>
              <option value="M">Masculino</option>
              <option value="O">Otro</option>
            </Select>
          </Field>
          <Field label="Teléfono">
            <Input value={form.telefono} onChange={set('telefono')} />
          </Field>
          <Field label="Correo">
            <Input type="email" value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Dirección" className="sm:col-span-2">
            <Input value={form.direccion} onChange={set('direccion')} />
          </Field>
          <Field label="EPS">
            <Input value={form.eps} onChange={set('eps')} />
          </Field>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
        </div>
      </form>
    </Modal>
  )
}

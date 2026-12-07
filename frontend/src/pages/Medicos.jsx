import { useState } from 'react'
import { api } from '../api'
import { Alert, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Table, Td } from '../components/ui'
import { useApi } from '../hooks'

// Médicos y especialidades (HU-005)
export default function Medicos() {
  const medicos = useApi('/medicos')
  const especialidades = useApi('/especialidades')
  const [nuevoMedico, setNuevoMedico] = useState(false)
  const [nuevaEsp, setNuevaEsp] = useState(false)

  return (
    <>
      <PageHeader
        eyebrow="Médicos"
        title="Equipo médico"
        actions={
          <>
            <Button variant="dark" onClick={() => setNuevaEsp(true)}>
              Nueva especialidad
            </Button>
            <Button onClick={() => setNuevoMedico(true)}>Nuevo médico</Button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Médicos activos" className="lg:col-span-2">
          <Alert>{medicos.error}</Alert>
          {medicos.cargando ? (
            <Loading />
          ) : !medicos.data?.length ? (
            <Empty>No hay médicos registrados.</Empty>
          ) : (
            <Table head={['Nombre', 'Especialidad', 'Registro', 'Correo']}>
              {medicos.data.map((m) => (
                <tr key={m.id}>
                  <Td className="font-medium">{m.nombre}</Td>
                  <Td>{m.especialidad}</Td>
                  <Td className="text-slate">{m.registro_medico}</Td>
                  <Td className="text-slate">{m.email}</Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        <Card title="Especialidades">
          <ul className="space-y-2 text-sm">
            {especialidades.data?.map((e) => (
              <li key={e.id}>
                <p className="font-medium">{e.nombre}</p>
                {e.descripcion && <p className="text-slate">{e.descripcion}</p>}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <MedicoForm
        open={nuevoMedico}
        especialidades={especialidades.data || []}
        onClose={() => setNuevoMedico(false)}
        onSaved={() => {
          setNuevoMedico(false)
          medicos.recargar()
        }}
      />
      <EspecialidadForm
        open={nuevaEsp}
        onClose={() => setNuevaEsp(false)}
        onSaved={() => {
          setNuevaEsp(false)
          especialidades.recargar()
        }}
      />
    </>
  )
}

function MedicoForm({ open, especialidades, onClose, onSaved }) {
  const vacio = { nombre: '', email: '', password: '', especialidad_id: '', registro_medico: '', telefono: '' }
  const [form, setForm] = useState(vacio)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const guardar = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api('/medicos', {
        method: 'POST',
        body: { ...form, especialidad_id: Number(form.especialidad_id), telefono: form.telefono || null },
      })
      setForm(vacio)
      onSaved()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Modal open={open} title="Nuevo médico" onClose={onClose}>
      <form onSubmit={guardar} className="space-y-4">
        <Alert>{error}</Alert>
        <Field label="Nombre completo">
          <Input value={form.nombre} onChange={set('nombre')} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Correo (usuario)">
            <Input type="email" value={form.email} onChange={set('email')} required />
          </Field>
          <Field label="Contraseña inicial">
            <Input type="password" value={form.password} onChange={set('password')} required minLength={8} />
          </Field>
          <Field label="Especialidad">
            <Select value={form.especialidad_id} onChange={set('especialidad_id')} required>
              <option value="">Selecciona…</option>
              {especialidades.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Registro médico">
            <Input value={form.registro_medico} onChange={set('registro_medico')} required />
          </Field>
          <Field label="Teléfono">
            <Input value={form.telefono} onChange={set('telefono')} />
          </Field>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button>Crear médico</Button>
        </div>
      </form>
    </Modal>
  )
}

function EspecialidadForm({ open, onClose, onSaved }) {
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [error, setError] = useState('')

  const guardar = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api('/especialidades', { method: 'POST', body: { nombre, descripcion: descripcion || null } })
      setNombre('')
      setDescripcion('')
      onSaved()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Modal open={open} title="Nueva especialidad" onClose={onClose}>
      <form onSubmit={guardar} className="space-y-4">
        <Alert>{error}</Alert>
        <Field label="Nombre">
          <Input value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={3} />
        </Field>
        <Field label="Descripción">
          <Input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button>Crear</Button>
        </div>
      </form>
    </Modal>
  )
}

import { useState } from 'react'
import { api } from '../api'
import { Alert, Button, Card, Field, Input, Loading, Modal, PageHeader, Select, Table, Td } from '../components/ui'
import { useApi } from '../hooks'

const ROL = { admin: 'Administrador', recepcionista: 'Recepción', medico: 'Médico' }

// Gestión de usuarios (HU-002)
export default function Usuarios() {
  const { data, error, cargando, recargar } = useApi('/usuarios')
  const [nuevo, setNuevo] = useState(false)
  const [msg, setMsg] = useState('')

  const alternar = async (u) => {
    setMsg('')
    try {
      await api(`/usuarios/${u.id}`, { method: 'PATCH', body: { activo: !u.activo } })
      recargar()
    } catch (e) {
      setMsg(e.message)
    }
  }

  return (
    <>
      <PageHeader eyebrow="Usuarios" title="Gestión de usuarios" actions={<Button onClick={() => setNuevo(true)}>Nuevo usuario</Button>} />
      <Card>
        <div className="mb-4 space-y-2">
          <Alert>{error || msg}</Alert>
          <Alert kind="info">Los médicos se crean desde la sección Médicos, porque necesitan especialidad y registro.</Alert>
        </div>
        {cargando ? (
          <Loading />
        ) : (
          <Table head={['Nombre', 'Correo', 'Rol', 'Estado', '']}>
            {data?.map((u) => (
              <tr key={u.id}>
                <Td className="font-medium">{u.nombre}</Td>
                <Td className="text-slate">{u.email}</Td>
                <Td>{ROL[u.rol]}</Td>
                <Td>
                  <span className={u.activo ? 'font-medium text-ink' : 'text-slate'}>{u.activo ? 'Activo' : 'Inactivo'}</span>
                </Td>
                <Td className="text-right">
                  <Button size="sm" variant={u.activo ? 'danger' : 'ghost'} onClick={() => alternar(u)}>
                    {u.activo ? 'Desactivar' : 'Activar'}
                  </Button>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <UsuarioForm
        open={nuevo}
        onClose={() => setNuevo(false)}
        onSaved={() => {
          setNuevo(false)
          recargar()
        }}
      />
    </>
  )
}

function UsuarioForm({ open, onClose, onSaved }) {
  const vacio = { nombre: '', email: '', password: '', rol: 'recepcionista' }
  const [form, setForm] = useState(vacio)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const guardar = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api('/usuarios', { method: 'POST', body: form })
      setForm(vacio)
      onSaved()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Modal open={open} title="Nuevo usuario" onClose={onClose}>
      <form onSubmit={guardar} className="space-y-4">
        <Alert>{error}</Alert>
        <Field label="Nombre">
          <Input value={form.nombre} onChange={set('nombre')} required minLength={3} />
        </Field>
        <Field label="Correo">
          <Input type="email" value={form.email} onChange={set('email')} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contraseña">
            <Input type="password" value={form.password} onChange={set('password')} required minLength={8} />
          </Field>
          <Field label="Rol">
            <Select value={form.rol} onChange={set('rol')}>
              <option value="recepcionista">Recepción</option>
              <option value="admin">Administrador</option>
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button>Crear usuario</Button>
        </div>
      </form>
    </Modal>
  )
}

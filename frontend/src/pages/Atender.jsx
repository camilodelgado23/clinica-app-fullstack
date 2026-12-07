import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import Historial from '../components/Historial'
import { Alert, Button, Card, Field, Input, Loading, PageHeader, Textarea, fmtFechaHora } from '../components/ui'
import { useApi } from '../hooks'

// Registrar la consulta de una cita (HU-009)
export default function Atender() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data: cita, error, cargando } = useApi(`/citas/${id}`)
  const [form, setForm] = useState({ diagnostico: '', tratamiento: '', notas: '' })
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)

  if (cargando) return <Loading />
  if (error) return <Alert>{error}</Alert>

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    setErrorForm('')
    try {
      await api(`/citas/${id}/consulta`, { method: 'POST', body: form })
      navigate('/agenda')
    } catch (err) {
      setErrorForm(err.message)
      setGuardando(false)
    }
  }

  return (
    <>
      <PageHeader title={`Consulta: ${cita.paciente}`} subtitle={`${fmtFechaHora(cita.fecha_hora)} · ${cita.motivo}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Registro de la consulta">
          {cita.tiene_consulta ? (
            <Alert kind="info">Esta cita ya tiene una consulta registrada.</Alert>
          ) : (
            <form onSubmit={guardar} className="space-y-4">
              <Alert>{errorForm}</Alert>
              <Field label="Diagnóstico *">
                <Input value={form.diagnostico} onChange={set('diagnostico')} required minLength={3} />
              </Field>
              <Field label="Tratamiento">
                <Textarea value={form.tratamiento} onChange={set('tratamiento')} />
              </Field>
              <Field label="Notas de evolución">
                <Textarea value={form.notas} onChange={set('notas')} />
              </Field>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
                  Volver
                </Button>
                <Button disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar y marcar atendida'}</Button>
              </div>
            </form>
          )}
        </Card>
        <Historial pacienteId={cita.paciente_id} />
      </div>
    </>
  )
}

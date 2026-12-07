import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import Historial from '../components/Historial'
import { Alert, Button, Card, Eyebrow, Field, Input, Loading, Textarea, fmtHora } from '../components/ui'
import { useApi } from '../hooks'

const SEXO = { F: 'Femenino', M: 'Masculino', O: 'Otro' }

function edad(fecha) {
  const n = new Date(fecha + 'T00:00')
  const h = new Date()
  return h.getFullYear() - n.getFullYear() - (h < new Date(h.getFullYear(), n.getMonth(), n.getDate()) ? 1 : 0)
}

// Registrar la consulta de una cita (HU-009)
export default function Atender() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data: cita, error, cargando } = useApi(`/citas/${id}`)
  const paciente = useApi(cita ? `/pacientes/${cita.paciente_id}` : null)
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

  const p = paciente.data

  return (
    <>
      <Eyebrow className="mb-2">
        Consulta · Hoy {fmtHora(cita.fecha_hora)} · {cita.duracion_min} min
      </Eyebrow>
      <h1 className="text-[44px] font-bold leading-[1.07] tracking-[-0.01em] text-ink">{cita.paciente}</h1>
      <p className="mt-2 mb-7 text-base text-slate">
        {cita.paciente_documento}
        {p && ` · ${edad(p.fecha_nacimiento)} años · ${SEXO[p.sexo]} · ${p.eps || 'sin EPS'}`} · {cita.motivo}
      </p>

      <div className="grid gap-6 lg:grid-cols-[1fr_460px]">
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
              <div className="flex items-center justify-between gap-3 border-t border-fog pt-4">
                <p className="text-xs text-slate">Al guardar, la cita pasa a «Atendida»</p>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
                    Volver
                  </Button>
                  <Button disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar consulta'}</Button>
                </div>
              </div>
            </form>
          )}
        </Card>
        <Historial pacienteId={cita.paciente_id} />
      </div>
    </>
  )
}

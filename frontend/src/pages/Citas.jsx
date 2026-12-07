import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import {
  Alert, Button, Card, ESTADO_TEXTO, Empty, EstadoBadge, Field, Input, Loading, Modal, PageHeader, Select, Table, Td,
  fmtFechaHora, fmtHora, hoyISO, sumarDias,
} from '../components/ui'
import { useApi } from '../hooks'

export default function Citas() {
  const hoy = hoyISO()
  const [filtros, setFiltros] = useState({ desde: hoy, hasta: sumarDias(hoy, 7), medico_id: '', estado: '' })
  const { data: citas, error, cargando, recargar } = useApi('/citas', filtros)
  const medicos = useApi('/medicos')
  const [nueva, setNueva] = useState(false)
  const [reprogramar, setReprogramar] = useState(null)
  const [mensaje, setMensaje] = useState({ kind: 'ok', text: '' })

  const set = (k) => (e) => setFiltros({ ...filtros, [k]: e.target.value })

  const accion = async (cita, tipo) => {
    setMensaje({ text: '' })
    try {
      if (tipo === 'cancelar') {
        if (!window.confirm(`¿Cancelar la cita de ${cita.paciente}?`)) return
        await api(`/citas/${cita.id}/cancelar`, { method: 'POST' })
      } else {
        await api(`/citas/${cita.id}`, { method: 'PUT', body: { estado: tipo } })
      }
      setMensaje({ kind: 'ok', text: 'Cita actualizada.' })
      recargar()
    } catch (e) {
      setMensaje({ kind: 'error', text: e.message })
    }
  }

  return (
    <>
      <PageHeader title="Citas" subtitle="Agenda de la clínica" actions={<Button onClick={() => setNueva(true)}>Nueva cita</Button>} />

      <Card className="mb-6">
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Desde">
            <Input type="date" value={filtros.desde} onChange={set('desde')} />
          </Field>
          <Field label="Hasta">
            <Input type="date" value={filtros.hasta} onChange={set('hasta')} />
          </Field>
          <Field label="Médico">
            <Select value={filtros.medico_id} onChange={set('medico_id')}>
              <option value="">Todos</option>
              {medicos.data?.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre} · {m.especialidad}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Estado">
            <Select value={filtros.estado} onChange={set('estado')}>
              <option value="">Todos</option>
              {Object.entries(ESTADO_TEXTO).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>

      <Card title={citas ? `${citas.length} cita(s)` : 'Citas'}>
        <div className="mb-4 space-y-2">
          <Alert>{error}</Alert>
          <Alert kind={mensaje.kind}>{mensaje.text}</Alert>
        </div>
        {cargando ? (
          <Loading />
        ) : !citas?.length ? (
          <Empty>No hay citas con esos filtros.</Empty>
        ) : (
          <Table head={['Fecha', 'Paciente', 'Médico', 'Motivo', 'Estado', 'Acciones']}>
            {citas.map((c) => {
              const activa = ['programada', 'confirmada'].includes(c.estado)
              const pasada = new Date(c.fecha_hora) < new Date()
              return (
                <tr key={c.id}>
                  <Td className="whitespace-nowrap">
                    {fmtFechaHora(c.fecha_hora)}
                    <span className="block text-xs text-slate-500">{c.duracion_min} min</span>
                  </Td>
                  <Td>
                    <Link to={`/pacientes/${c.paciente_id}`} className="font-medium hover:underline">
                      {c.paciente}
                    </Link>
                    <span className="block text-xs text-slate-500">{c.paciente_documento}</span>
                  </Td>
                  <Td>
                    {c.medico}
                    <span className="block text-xs text-slate-500">{c.especialidad}</span>
                  </Td>
                  <Td className="text-slate-600">{c.motivo}</Td>
                  <Td>
                    <EstadoBadge estado={c.estado} />
                  </Td>
                  <Td>
                    {activa && (
                      <div className="flex flex-wrap gap-1">
                        {c.estado === 'programada' && !pasada && (
                          <Button size="sm" variant="secondary" onClick={() => accion(c, 'confirmada')}>
                            Confirmar
                          </Button>
                        )}
                        {!pasada && (
                          <Button size="sm" variant="secondary" onClick={() => setReprogramar(c)}>
                            Reprogramar
                          </Button>
                        )}
                        {pasada && (
                          <Button size="sm" variant="secondary" onClick={() => accion(c, 'no_asistio')}>
                            No asistió
                          </Button>
                        )}
                        <Button size="sm" variant="danger" onClick={() => accion(c, 'cancelar')}>
                          Cancelar
                        </Button>
                      </div>
                    )}
                  </Td>
                </tr>
              )
            })}
          </Table>
        )}
      </Card>

      <CitaForm
        open={nueva}
        onClose={() => setNueva(false)}
        onSaved={() => {
          setNueva(false)
          setMensaje({ kind: 'ok', text: 'Cita agendada correctamente.' })
          recargar()
        }}
      />
      <Reprogramar
        cita={reprogramar}
        onClose={() => setReprogramar(null)}
        onSaved={() => {
          setReprogramar(null)
          setMensaje({ kind: 'ok', text: 'Cita reprogramada.' })
          recargar()
        }}
      />
    </>
  )
}

// Formulario para agendar (HU-006). Reutilizado desde el detalle del paciente.
export function CitaForm({ open, onClose, onSaved, pacienteInicial }) {
  const medicos = useApi(open ? '/medicos' : null)
  const [paciente, setPaciente] = useState(null)
  const [q, setQ] = useState('')
  const [resultados, setResultados] = useState([])
  const [form, setForm] = useState({ medico_id: '', fecha: '', hora: '08:00', duracion_min: 30, motivo: '' })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const ocupadas = useApi(form.medico_id && form.fecha ? '/citas' : null, { medico_id: form.medico_id, fecha: form.fecha })

  useEffect(() => {
    if (open) {
      setPaciente(pacienteInicial || null)
      setQ('')
      setResultados([])
      setForm({ medico_id: '', fecha: sumarDias(hoyISO(), 1), hora: '08:00', duracion_min: 30, motivo: '' })
      setError('')
    }
  }, [open, pacienteInicial])

  useEffect(() => {
    if (!q.trim() || paciente) return setResultados([])
    const t = setTimeout(() => {
      api('/pacientes', { params: { q, size: 6 } }).then((d) => setResultados(d.items)).catch(() => {})
    }, 250)
    return () => clearTimeout(t)
  }, [q, paciente])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const guardar = async (e) => {
    e.preventDefault()
    if (!paciente) return setError('Selecciona un paciente')
    setGuardando(true)
    setError('')
    try {
      await api('/citas', {
        method: 'POST',
        body: {
          paciente_id: paciente.id,
          medico_id: Number(form.medico_id),
          fecha_hora: `${form.fecha}T${form.hora}:00`,
          duracion_min: Number(form.duracion_min),
          motivo: form.motivo,
        },
      })
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  const ocupadasActivas = (ocupadas.data || []).filter((c) => c.estado !== 'cancelada')

  return (
    <Modal open={open} title="Agendar cita" onClose={onClose} wide>
      <form onSubmit={guardar} className="space-y-4">
        <Alert>{error}</Alert>
        <Field label="Paciente">
          {paciente ? (
            <div className="flex items-center justify-between rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <span>
                <strong>
                  {paciente.nombres} {paciente.apellidos}
                </strong>{' '}
                <span className="text-slate-500">· {paciente.documento}</span>
              </span>
              {!pacienteInicial && (
                <button type="button" className="text-brand-700 hover:underline" onClick={() => setPaciente(null)}>
                  Cambiar
                </button>
              )}
            </div>
          ) : (
            <div className="relative">
              <Input placeholder="Escribe documento o nombre…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
              {resultados.length > 0 && (
                <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
                  {resultados.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => setPaciente(p)}
                        className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
                      >
                        {p.nombres} {p.apellidos} <span className="text-slate-500">· {p.documento}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Médico">
            <Select value={form.medico_id} onChange={set('medico_id')} required>
              <option value="">Selecciona…</option>
              {medicos.data?.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre} · {m.especialidad}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Motivo">
            <Input value={form.motivo} onChange={set('motivo')} required minLength={3} />
          </Field>
          <Field label="Fecha">
            <Input type="date" value={form.fecha} min={hoyISO()} onChange={set('fecha')} required />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Hora">
              <Input type="time" step="900" value={form.hora} onChange={set('hora')} required />
            </Field>
            <Field label="Duración">
              <Select value={form.duracion_min} onChange={set('duracion_min')}>
                {[15, 20, 30, 45, 60, 90, 120].map((d) => (
                  <option key={d} value={d}>
                    {d} min
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </div>

        {form.medico_id && form.fecha && (
          <div className="rounded-lg bg-slate-50 p-3 text-sm">
            <p className="mb-1 font-medium text-slate-700">Horarios ocupados del médico ese día</p>
            {ocupadasActivas.length === 0 ? (
              <p className="text-slate-500">Ninguno, la agenda está libre.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {ocupadasActivas.map((c) => (
                  <span key={c.id} className="rounded bg-white px-2 py-0.5 text-xs ring-1 ring-slate-200">
                    {fmtHora(c.fecha_hora)} · {c.duracion_min} min
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={guardando}>{guardando ? 'Agendando…' : 'Agendar'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function Reprogramar({ cita, onClose, onSaved }) {
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (cita) {
      setFecha(cita.fecha_hora.slice(0, 10))
      setHora(cita.fecha_hora.slice(11, 16))
      setError('')
    }
  }, [cita])

  const guardar = async (e) => {
    e.preventDefault()
    try {
      await api(`/citas/${cita.id}`, { method: 'PUT', body: { fecha_hora: `${fecha}T${hora}:00` } })
      onSaved()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Modal open={Boolean(cita)} title="Reprogramar cita" onClose={onClose}>
      {cita && (
        <form onSubmit={guardar} className="space-y-4">
          <p className="text-sm text-slate-600">
            {cita.paciente} con {cita.medico}
          </p>
          <Alert>{error}</Alert>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Nueva fecha">
              <Input type="date" value={fecha} min={hoyISO()} onChange={(e) => setFecha(e.target.value)} required />
            </Field>
            <Field label="Nueva hora">
              <Input type="time" step="900" value={hora} onChange={(e) => setHora(e.target.value)} required />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cerrar
            </Button>
            <Button>Guardar</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

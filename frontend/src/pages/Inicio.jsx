import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import {
  Alert, Button, Card, Empty, EstadoBadge, Loading, PageHeader, Segmented,
  fmtHora, hoyISO, sumarDias,
} from '../components/ui'
import { useApi } from '../hooks'
import { CitaForm } from './Citas'
import { PacienteForm } from './Pacientes'

const CUPOS_POR_DIA = 8 // supuesto del frontend: cupos diarios por médico, no viene del backend

export default function Inicio() {
  const { usuario } = useAuth()
  const hoy = hoyISO()
  const esMedico = usuario.rol === 'medico'
  const esGestion = !esMedico

  const { data: citasHoy, error, cargando, recargar } = useApi('/citas', { desde: hoy, hasta: hoy })
  const catorce = useApi('/citas', { desde: sumarDias(hoy, -13), hasta: hoy })
  const treinta = useApi('/citas', { desde: sumarDias(hoy, -30), hasta: hoy })
  const medicos = useApi('/medicos')

  const [franja, setFranja] = useState('todo')
  const [nuevaCita, setNuevaCita] = useState(false)
  const [nuevoPaciente, setNuevoPaciente] = useState(false)
  const [mensaje, setMensaje] = useState('')

  const activasHoy = (citasHoy || []).filter((c) => c.estado !== 'cancelada')
  const confirmadasHoy = activasHoy.filter((c) => c.estado === 'confirmada')

  const porDia = useMemo(() => {
    const dias = Array.from({ length: 14 }, (_, i) => sumarDias(hoy, i - 13))
    const conteo = Object.fromEntries(dias.map((d) => [d, 0]))
    for (const c of catorce.data || []) {
      if (c.estado === 'cancelada') continue
      const d = c.fecha_hora.slice(0, 10)
      if (d in conteo) conteo[d] += 1
    }
    return dias.map((d) => ({ fecha: d, n: conteo[d] }))
  }, [catorce.data, hoy])

  const inasistencia = useMemo(() => {
    const d = treinta.data || []
    const noAsistio = d.filter((c) => c.estado === 'no_asistio').length
    const atendida = d.filter((c) => c.estado === 'atendida').length
    const denom = noAsistio + atendida
    return denom ? noAsistio / denom : 0
  }, [treinta.data])

  const porMedico = (medicos.data || []).map((m) => ({
    ...m,
    n: activasHoy.filter((c) => c.medico_id === m.id).length,
  }))

  const porFranja = activasHoy.filter((c) => {
    const hora = Number(c.fecha_hora.slice(11, 13))
    if (franja === 'manana') return hora < 12
    if (franja === 'tarde') return hora >= 12
    return true
  })

  const proxima = activasHoy
    .filter((c) => ['programada', 'confirmada'].includes(c.estado) && new Date(c.fecha_hora) >= new Date())
    .sort((a, b) => new Date(a.fecha_hora) - new Date(b.fecha_hora))[0]

  const confirmar = async (c) => {
    setMensaje('')
    try {
      await api(`/citas/${c.id}`, { method: 'PUT', body: { estado: 'confirmada' } })
      recargar()
    } catch (e) {
      setMensaje(e.message)
    }
  }

  const diaSemana = new Date(hoy + 'T00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <>
      <PageHeader
        eyebrow={`Agenda · ${diaSemana}`}
        title={`${activasHoy.length} citas hoy, ${confirmadasHoy.length} confirmadas`}
        actions={
          esGestion ? (
            <>
              <Button variant="dark" onClick={() => setNuevoPaciente(true)}>
                Registrar paciente
              </Button>
              <Button onClick={() => setNuevaCita(true)}>Nueva cita</Button>
            </>
          ) : (
            <Link to="/agenda" className="text-sm font-medium text-action hover:underline">
              Mi agenda →
            </Link>
          )
        }
      />
      <Alert>{error || mensaje}</Alert>

      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <GraficaDias dias={porDia} />
        <GraficaOcupacion medicos={porMedico} />
        <GraficaInasistencia tasa={inasistencia} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card
          title="Agenda del día"
          actions={
            <Segmented
              value={franja}
              onChange={setFranja}
              options={[
                { value: 'todo', label: 'Todo el día' },
                { value: 'manana', label: 'Mañana' },
                { value: 'tarde', label: 'Tarde' },
              ]}
            />
          }
        >
          {cargando ? (
            <Loading />
          ) : porFranja.length === 0 ? (
            <Empty>No hay citas en esta franja.</Empty>
          ) : (
            <ul className="divide-y divide-mist">
              {porFranja.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-4 py-3">
                  <div className="w-16 font-semibold text-ink">{fmtHora(c.fecha_hora)}</div>
                  <div className="min-w-48 flex-1">
                    <Link to={`/pacientes/${c.paciente_id}`} className="font-medium text-ink hover:underline">
                      {c.paciente}
                    </Link>
                    <span className="block text-sm text-slate">{c.motivo}</span>
                  </div>
                  <div className="text-sm text-slate">
                    {c.medico}
                    <span className="block text-xs">{c.especialidad}</span>
                  </div>
                  <EstadoBadge estado={c.estado} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <Card title="Próxima cita">
            {!proxima ? (
              <Empty>No hay más citas hoy.</Empty>
            ) : (
              <div>
                <p className="text-[36px] font-bold leading-none text-ink">{fmtHora(proxima.fecha_hora)}</p>
                <p className="mt-2 font-medium text-ink">{proxima.paciente}</p>
                <p className="text-sm text-slate">
                  {proxima.medico} · {proxima.especialidad}
                </p>
                <div className="mt-4 flex gap-2">
                  <Link to="/citas">
                    <Button variant="ghost" size="sm">
                      Reprogramar
                    </Button>
                  </Link>
                  {proxima.estado === 'programada' && (
                    <Button variant="dark" size="sm" onClick={() => confirmar(proxima)}>
                      Confirmar
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Card>

          <Card title="Médicos hoy">
            {!porMedico.length ? (
              <Empty>Sin médicos registrados.</Empty>
            ) : (
              <ul className="space-y-3">
                {porMedico.map((m) => (
                  <li key={m.id} className="flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">{m.nombre}</span>
                    <span className="text-slate">{m.n} citas</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <CitaForm open={nuevaCita} onClose={() => setNuevaCita(false)} onSaved={() => { setNuevaCita(false); recargar() }} />
      <PacienteForm
        paciente={nuevoPaciente ? {} : null}
        onClose={() => setNuevoPaciente(false)}
        onSaved={() => setNuevoPaciente(false)}
      />
    </>
  )
}

function GraficaDias({ dias }) {
  const max = Math.max(1, ...dias.map((d) => d.n))
  const hoy = hoyISO()
  const hoyN = dias.find((d) => d.fecha === hoy)?.n || 0
  const promedio = dias.length
    ? (dias.reduce((s, d) => s + d.n, 0) / dias.length).toLocaleString('es-CO', { maximumFractionDigits: 1 })
    : 0
  return (
    <Card title="Citas por día">
      <p className="mb-3 text-xs text-slate">Últimas 2 semanas</p>
      <div className="flex h-28 items-end gap-1.5">
        {dias.map((d) => (
          <div
            key={d.fecha}
            className={`flex-1 rounded-t-[4px] ${d.fecha === hoy ? 'bg-signal' : 'bg-graphite'}`}
            style={{ height: `${Math.max(4, (d.n / max) * 100)}%` }}
            title={`${d.fecha}: ${d.n}`}
          />
        ))}
      </div>
      <p className="mt-3 text-sm text-slate">
        {hoyN} hoy · promedio {promedio}
      </p>
    </Card>
  )
}

function GraficaOcupacion({ medicos }) {
  return (
    <Card title="Ocupación por médico">
      {!medicos.length ? (
        <Empty>Sin médicos.</Empty>
      ) : (
        <div className="space-y-3">
          {medicos.map((m) => (
            <div key={m.id}>
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-ink">{m.nombre}</span>
                <span className="text-slate">
                  {m.n} de {CUPOS_POR_DIA}
                </span>
              </div>
              <div className="h-2 rounded-full bg-mist">
                <div
                  className="h-2 rounded-full bg-ink"
                  style={{ width: `${Math.min(100, (m.n / CUPOS_POR_DIA) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function GraficaInasistencia({ tasa }) {
  const r = 46
  const c = 2 * Math.PI * r
  return (
    <Card title="Inasistencia">
      <p className="mb-3 text-xs text-slate">Últimos 30 días</p>
      <div className="flex items-center justify-center">
        <svg viewBox="0 0 120 120" className="h-32 w-32">
          <circle cx="60" cy="60" r={r} fill="none" stroke="var(--color-mist)" strokeWidth="10" />
          <circle
            cx="60" cy="60" r={r} fill="none" stroke="var(--color-signal)" strokeWidth="10"
            strokeDasharray={`${c * tasa} ${c}`} strokeLinecap="round" transform="rotate(-90 60 60)"
          />
          <text x="60" y="66" textAnchor="middle" fontSize="18" fontWeight="700" fill="var(--color-ink)">
            {(tasa * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %
          </text>
        </svg>
      </div>
    </Card>
  )
}

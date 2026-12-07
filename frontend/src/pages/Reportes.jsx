import { useState } from 'react'
import { Alert, Card, ESTADO_TEXTO, Field, Input, Loading, PageHeader, hoyISO, sumarDias } from '../components/ui'
import { useApi } from '../hooks'

const COLOR_ESTADO = {
  programada: 'bg-steel',
  confirmada: 'bg-steel',
  atendida: 'bg-ink',
  cancelada: 'bg-steel',
  no_asistio: 'bg-signal',
}

// Reportes de operación (HU-011)
export default function Reportes() {
  const hoy = hoyISO()
  const [rango, setRango] = useState({ desde: sumarDias(hoy, -30), hasta: hoy })
  const { data: r, error, cargando } = useApi('/reportes/resumen', rango)
  const max = r ? Math.max(1, ...Object.values(r.por_estado)) : 1

  return (
    <>
      <PageHeader
        eyebrow="Reportes · Últimos 30 días"
        title={r ? `${r.total_citas} citas, ${r.por_estado.atendida} atendidas` : 'Reportes'}
        actions={
          <div className="flex gap-3">
            <Field label="Desde">
              <Input type="date" value={rango.desde} onChange={(e) => setRango({ ...rango, desde: e.target.value })} />
            </Field>
            <Field label="Hasta">
              <Input type="date" value={rango.hasta} onChange={(e) => setRango({ ...rango, hasta: e.target.value })} />
            </Field>
          </div>
        }
      />
      <Alert>{error}</Alert>
      {cargando || !r ? (
        <Loading />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-3">
            <Card title="Citas por estado">
              <div className="space-y-3">
                {Object.entries(r.por_estado).map(([estado, n]) => (
                  <div key={estado}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="text-ink">{ESTADO_TEXTO[estado]}</span>
                      <span className="font-medium tabular-nums text-ink">{n}</span>
                    </div>
                    <div className="h-2 rounded-full bg-mist">
                      <div className={`h-2 rounded-full ${COLOR_ESTADO[estado]}`} style={{ width: `${(n / max) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card title="Inasistencia">
              <AnilloInasistencia tasa={r.tasa_inasistencia} />
            </Card>

            <Card title="Pacientes nuevos">
              <p className="text-[52px] font-bold leading-none text-ink">{r.pacientes_registrados}</p>
              <p className="mt-2 text-sm text-slate">registrados en el rango</p>
            </Card>
          </div>

          <Card
            title="Citas por médico"
            actions={
              <div className="flex items-center gap-4 text-xs text-slate">
                <Leyenda color="bg-ink" label="Atendidas" />
                <Leyenda color="bg-signal" label="No asistió" />
                <Leyenda color="bg-steel" label="Otras" />
              </div>
            }
          >
            <div className="space-y-4">
              {r.por_medico.map((m) => {
                const otras = Math.max(0, m.total - m.atendidas - m.no_asistio)
                const total = Math.max(1, m.total)
                return (
                  <div key={m.medico_id}>
                    <div className="mb-1 flex items-baseline justify-between">
                      <div>
                        <span className="font-medium text-ink">{m.medico}</span>
                        <span className="ml-2 text-xs text-slate">{m.especialidad}</span>
                      </div>
                      <span className="text-xs text-slate">
                        {m.total} total · {m.atendidas} atendidas · {m.no_asistio} no asistió
                      </span>
                    </div>
                    <div className="flex h-2.5 overflow-hidden rounded-full bg-mist">
                      <div className="h-full bg-ink" style={{ width: `${(m.atendidas / total) * 100}%` }} />
                      <div className="h-full bg-signal" style={{ width: `${(m.no_asistio / total) * 100}%` }} />
                      <div className="h-full bg-steel" style={{ width: `${(otras / total) * 100}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      )}
    </>
  )
}

function Leyenda({ color, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}
    </span>
  )
}

function AnilloInasistencia({ tasa }) {
  const r = 46
  const c = 2 * Math.PI * r
  return (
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
  )
}

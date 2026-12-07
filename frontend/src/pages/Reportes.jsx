import { useState } from 'react'
import { Alert, Card, ESTADO_TEXTO, Field, Input, Loading, PageHeader, Table, Td, hoyISO, sumarDias } from '../components/ui'
import { useApi } from '../hooks'

const COLOR = {
  programada: 'bg-sky-500',
  confirmada: 'bg-indigo-500',
  atendida: 'bg-emerald-500',
  cancelada: 'bg-slate-400',
  no_asistio: 'bg-amber-500',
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
        title="Reportes"
        subtitle="Operación de la clínica en el rango elegido"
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
          <div className="grid gap-4 sm:grid-cols-4">
            <Stat label="Citas en el rango" valor={r.total_citas} />
            <Stat label="Atendidas" valor={r.por_estado.atendida} />
            <Stat label="Tasa de inasistencia" valor={`${(r.tasa_inasistencia * 100).toFixed(1)} %`} nota="no asistió ÷ (atendidas + no asistió)" />
            <Stat label="Pacientes nuevos" valor={r.pacientes_registrados} />
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card title="Citas por estado" className="lg:col-span-2">
              <div className="space-y-3">
                {Object.entries(r.por_estado).map(([estado, n]) => (
                  <div key={estado}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{ESTADO_TEXTO[estado]}</span>
                      <span className="font-medium tabular-nums">{n}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div className={`h-2 rounded-full ${COLOR[estado]}`} style={{ width: `${(n / max) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
            <Card title="Citas por médico" className="lg:col-span-3">
              <Table head={['Médico', 'Total', 'Atendidas', 'No asistió']}>
                {r.por_medico.map((m) => (
                  <tr key={m.medico_id}>
                    <Td>
                      {m.medico}
                      <span className="block text-xs text-slate-500">{m.especialidad}</span>
                    </Td>
                    <Td className="tabular-nums">{m.total}</Td>
                    <Td className="tabular-nums">{m.atendidas}</Td>
                    <Td className="tabular-nums">{m.no_asistio}</Td>
                  </tr>
                ))}
              </Table>
            </Card>
          </div>
        </div>
      )}
    </>
  )
}

function Stat({ label, valor, nota }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">{valor}</p>
      {nota && <p className="mt-1 text-xs text-slate-400">{nota}</p>}
    </div>
  )
}

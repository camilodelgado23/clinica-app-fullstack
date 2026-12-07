import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, Empty, EstadoBadge, Input, Loading, PageHeader, fmtFecha, fmtHora, hoyISO, sumarDias } from '../components/ui'
import { useApi } from '../hooks'

// Agenda del día del médico (HU-008)
export default function Agenda() {
  const [fecha, setFecha] = useState(hoyISO())
  const { data: citas, error, cargando } = useApi('/citas', { fecha })

  return (
    <>
      <PageHeader
        title="Mi agenda"
        subtitle={fmtFecha(fecha)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setFecha(sumarDias(fecha, -1))}>
              ← Anterior
            </Button>
            <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            <Button variant="secondary" onClick={() => setFecha(sumarDias(fecha, 1))}>
              Siguiente →
            </Button>
          </>
        }
      />
      <Card>
        <Alert>{error}</Alert>
        {cargando ? (
          <Loading />
        ) : !citas?.length ? (
          <Empty>No tienes citas este día.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {citas.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-4 py-3">
                <div className="w-20 text-lg font-semibold text-slate-900">{fmtHora(c.fecha_hora)}</div>
                <div className="min-w-48 flex-1">
                  <Link to={`/pacientes/${c.paciente_id}`} className="font-medium hover:underline">
                    {c.paciente}
                  </Link>
                  <p className="text-sm text-slate-500">
                    {c.motivo} · {c.duracion_min} min
                  </p>
                </div>
                <EstadoBadge estado={c.estado} />
                {['programada', 'confirmada'].includes(c.estado) && (
                  <Link
                    to={`/citas/${c.id}/atender`}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
                  >
                    Atender
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}

import { Link } from 'react-router-dom'
import { useAuth } from '../auth'
import { Alert, Card, Empty, EstadoBadge, Loading, PageHeader, Table, Td, fmtFechaHora, hoyISO, sumarDias } from '../components/ui'
import { useApi } from '../hooks'

export default function Inicio() {
  const { usuario } = useAuth()
  const hoy = hoyISO()
  const { data: citas, error, cargando } = useApi('/citas', { desde: hoy, hasta: sumarDias(hoy, 7) })

  const activas = (citas || []).filter((c) => ['programada', 'confirmada'].includes(c.estado))
  const deHoy = activas.filter((c) => c.fecha_hora.startsWith(hoy))
  const esMedico = usuario.rol === 'medico'

  return (
    <>
      <PageHeader title={`Hola, ${usuario.nombre.split(' ')[0]}`} subtitle="Resumen de los próximos 7 días" />
      <Alert>{error}</Alert>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Citas hoy" valor={deHoy.length} />
        <Stat label="Citas próximos 7 días" valor={activas.length} />
        <Stat label="Confirmadas" valor={activas.filter((c) => c.estado === 'confirmada').length} />
      </div>

      <Card
        title="Próximas citas"
        actions={
          <Link to={esMedico ? '/agenda' : '/citas'} className="text-sm font-medium text-brand-700 hover:underline">
            {esMedico ? 'Ver mi agenda' : 'Gestionar citas'}
          </Link>
        }
      >
        {cargando ? (
          <Loading />
        ) : activas.length === 0 ? (
          <Empty>No hay citas en los próximos 7 días.</Empty>
        ) : (
          <Table head={['Fecha', 'Paciente', 'Médico', 'Motivo', 'Estado']}>
            {activas.slice(0, 10).map((c) => (
              <tr key={c.id}>
                <Td className="whitespace-nowrap">{fmtFechaHora(c.fecha_hora)}</Td>
                <Td>
                  <Link to={`/pacientes/${c.paciente_id}`} className="font-medium hover:underline">
                    {c.paciente}
                  </Link>
                </Td>
                <Td>{c.medico}</Td>
                <Td className="text-slate-600">{c.motivo}</Td>
                <Td>
                  <EstadoBadge estado={c.estado} />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  )
}

function Stat({ label, valor }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold text-slate-900">{valor}</p>
    </div>
  )
}

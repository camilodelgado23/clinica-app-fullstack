import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth'
import Historial from '../components/Historial'
import { Alert, Button, Card, Empty, EstadoBadge, Loading, PageHeader, Table, Td, fmtFecha, fmtFechaHora } from '../components/ui'
import { useApi } from '../hooks'
import { CitaForm } from './Citas'
import { PacienteForm } from './Pacientes'

const DOC = { CC: 'Cédula', TI: 'Tarjeta de identidad', CE: 'Cédula de extranjería', PA: 'Pasaporte', RC: 'Registro civil' }
const SEXO = { F: 'Femenino', M: 'Masculino', O: 'Otro' }

function edad(fecha) {
  const n = new Date(fecha + 'T00:00')
  const h = new Date()
  return h.getFullYear() - n.getFullYear() - (h < new Date(h.getFullYear(), n.getMonth(), n.getDate()) ? 1 : 0)
}

export default function PacienteDetalle() {
  const { id } = useParams()
  const { usuario } = useAuth()
  const { data: p, error, cargando, recargar } = useApi(`/pacientes/${id}`)
  const citas = useApi('/citas', { paciente_id: id })
  const [editar, setEditar] = useState(false)
  const [agendar, setAgendar] = useState(false)

  const gestion = usuario.rol !== 'medico'
  const clinico = usuario.rol !== 'recepcionista'

  if (cargando) return <Loading />
  if (error) return <Alert>{error}</Alert>

  return (
    <>
      <PageHeader
        eyebrow="Paciente"
        title={`${p.nombres} ${p.apellidos}`}
        subtitle={`${DOC[p.tipo_documento]} ${p.documento} · ${edad(p.fecha_nacimiento)} años`}
        actions={
          gestion && (
            <>
              <Button variant="ghost" onClick={() => setEditar(true)}>
                Editar datos
              </Button>
              <Button onClick={() => setAgendar(true)}>Agendar cita</Button>
            </>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Datos del paciente" className="lg:col-span-1">
          <dl className="space-y-3 text-sm">
            <Dato k="Nacimiento" v={fmtFecha(p.fecha_nacimiento)} />
            <Dato k="Sexo" v={SEXO[p.sexo]} />
            <Dato k="Teléfono" v={p.telefono} />
            <Dato k="Correo" v={p.email} />
            <Dato k="Dirección" v={p.direccion} />
            <Dato k="EPS" v={p.eps} />
          </dl>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          {clinico && <Historial pacienteId={id} />}
          <Card title={usuario.rol === 'medico' ? 'Citas conmigo' : 'Citas'}>
            {citas.cargando ? (
              <Loading />
            ) : !citas.data?.length ? (
              <Empty>Sin citas registradas.</Empty>
            ) : (
              <Table head={['Fecha', 'Médico', 'Motivo', 'Estado']}>
                {[...citas.data].reverse().map((c) => (
                  <tr key={c.id}>
                    <Td className="whitespace-nowrap">{fmtFechaHora(c.fecha_hora)}</Td>
                    <Td>
                      {c.medico}
                      <span className="block text-xs text-slate">{c.especialidad}</span>
                    </Td>
                    <Td className="text-slate">{c.motivo}</Td>
                    <Td>
                      {usuario.rol === 'medico' && ['programada', 'confirmada'].includes(c.estado) ? (
                        <Link to={`/citas/${c.id}/atender`} className="text-sm font-medium text-action hover:underline">
                          Atender
                        </Link>
                      ) : (
                        <EstadoBadge estado={c.estado} />
                      )}
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </div>
      </div>

      <PacienteForm
        paciente={editar ? p : null}
        onClose={() => setEditar(false)}
        onSaved={() => {
          setEditar(false)
          recargar()
        }}
      />
      <CitaForm
        open={agendar}
        pacienteInicial={p}
        onClose={() => setAgendar(false)}
        onSaved={() => {
          setAgendar(false)
          citas.recargar()
        }}
      />
    </>
  )
}

function Dato({ k, v }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate">{k}</dt>
      <dd className="text-ink">{v || '—'}</dd>
    </div>
  )
}

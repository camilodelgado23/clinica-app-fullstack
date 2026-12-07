import { useState } from 'react'
import { api } from '../api'
import { useApi } from '../hooks'
import { Alert, Button, Card, Empty, Loading, fmtFechaHora } from './ui'

// Historial clínico (HU-010) + resumen con IA (HU-012). Solo médico y administrador.
export default function Historial({ pacienteId }) {
  const { data, error, cargando } = useApi(`/pacientes/${pacienteId}/historial`)
  const [resumen, setResumen] = useState(null)
  const [errorIA, setErrorIA] = useState('')
  const [generando, setGenerando] = useState(false)

  const generar = async () => {
    setGenerando(true)
    setErrorIA('')
    try {
      setResumen(await api(`/pacientes/${pacienteId}/resumen-ia`))
    } catch (e) {
      setErrorIA(e.message)
    } finally {
      setGenerando(false)
    }
  }

  return (
    <Card
      title="Historia clínica"
      actions={
        <Button size="sm" variant="secondary" onClick={generar} disabled={generando || !data?.length}>
          {generando ? 'Generando…' : '✨ Resumen con IA'}
        </Button>
      }
    >
      <Alert>{error || errorIA}</Alert>
      {resumen && (
        <div className="mb-5 rounded-lg border border-brand-100 bg-brand-50 p-4">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-brand-700">
            Resumen {resumen.fuente === 'llm' ? 'generado con IA' : 'automático (por reglas)'}
          </p>
          <p className="text-sm leading-relaxed text-slate-800">{resumen.resumen}</p>
        </div>
      )}
      {cargando ? (
        <Loading />
      ) : !data?.length ? (
        <Empty>El paciente aún no tiene consultas registradas.</Empty>
      ) : (
        <ol className="relative space-y-5 border-l border-slate-200 pl-5">
          {data.map((h) => (
            <li key={h.consulta_id}>
              <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-brand-500" />
              <p className="text-xs text-slate-500">
                {fmtFechaHora(h.fecha)} · {h.especialidad} · {h.medico}
              </p>
              <p className="mt-0.5 font-medium text-slate-900">{h.diagnostico}</p>
              <p className="text-sm text-slate-600">Motivo: {h.motivo}</p>
              {h.tratamiento && <p className="text-sm text-slate-600">Tratamiento: {h.tratamiento}</p>}
              {h.notas && <p className="text-sm text-slate-500">Notas: {h.notas}</p>}
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

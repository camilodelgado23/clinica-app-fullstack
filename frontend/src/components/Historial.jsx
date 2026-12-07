import { useState } from 'react'
import { api } from '../api'
import { useApi } from '../hooks'
import { Alert, Button, Card, Empty, Eyebrow, Loading, fmtFechaHora } from './ui'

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
    <div className="space-y-6">
      <div className="rounded-card border border-[#bfdbfe] bg-ice p-5 dark:border-[#1e3a5f]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <Eyebrow className="text-indigo">Resumen con IA</Eyebrow>
            <p className="mt-1 text-xs text-indigo/80">Sin datos personales</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="border-indigo text-indigo hover:bg-paper/60"
            onClick={generar}
            disabled={generando || !data?.length}
          >
            {generando ? 'Generando…' : resumen ? 'Generar de nuevo' : 'Generar'}
          </Button>
        </div>
        <Alert>{errorIA}</Alert>
        {resumen && (
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-[0.1em] text-indigo">
              Fuente: {resumen.fuente === 'llm' ? 'IA' : 'reglas'}
            </p>
            <p className="text-sm leading-relaxed text-ink">{resumen.resumen}</p>
          </div>
        )}
      </div>

      <Card title="Historia clínica">
        <Alert>{error}</Alert>
        {cargando ? (
          <Loading />
        ) : !data?.length ? (
          <Empty>El paciente aún no tiene consultas registradas.</Empty>
        ) : (
          <ol className="relative space-y-5 border-l border-fog pl-5">
            {data.map((h, i) => (
              <li key={h.consulta_id}>
                <span className={`absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-paper ${i === 0 ? 'bg-signal' : 'bg-steel'}`} />
                <p className="text-xs text-slate">
                  {fmtFechaHora(h.fecha)} · {h.especialidad} · {h.medico}
                </p>
                <p className="mt-0.5 font-medium text-ink">{h.diagnostico}</p>
                <p className="text-sm text-slate">Motivo: {h.motivo}</p>
                {h.tratamiento && <p className="text-sm text-slate">Tratamiento: {h.tratamiento}</p>}
                {h.notas && <p className="text-sm text-slate">Notas: {h.notas}</p>}
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

// Carga datos de la API y expone { data, error, cargando, recargar }.
export function useApi(path, params) {
  const key = JSON.stringify(params || {})
  const [estado, setEstado] = useState({ data: null, error: '', cargando: true })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!path) return
    let vigente = true
    setEstado((s) => ({ ...s, cargando: true, error: '' }))
    api(path, { params: JSON.parse(key) })
      .then((data) => vigente && setEstado({ data, error: '', cargando: false }))
      .catch((e) => vigente && setEstado({ data: null, error: e.message, cargando: false }))
    return () => {
      vigente = false
    }
  }, [path, key, version])

  const recargar = useCallback(() => setVersion((v) => v + 1), [])
  return { ...estado, recargar }
}

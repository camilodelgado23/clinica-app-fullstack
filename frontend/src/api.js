// Cliente de la API: agrega el JWT a cada petición y traduce los errores de FastAPI.
const TOKEN_KEY = 'clinica_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function mensajeDeError(data, status) {
  if (!data) return `Error ${status}`
  if (typeof data.detail === 'string') return data.detail
  if (Array.isArray(data.detail)) {
    // Errores 422 de Pydantic: "campo: mensaje"
    return data.detail.map((e) => `${e.loc?.slice(1).join('.') || 'dato'}: ${e.msg}`).join(' · ')
  }
  return `Error ${status}`
}

export async function api(path, { method = 'GET', body, params, form } = {}) {
  const url = new URL(`/api${path}`, window.location.origin)
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v)
    })
  }
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let payload
  if (form) {
    payload = new URLSearchParams(form)
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  const res = await fetch(url, { method, headers, body: payload })
  const data = res.status === 204 ? null : await res.json().catch(() => null)

  if (res.status === 401 && token) {
    setToken(null)
    window.dispatchEvent(new Event('sesion-expirada'))
  }
  if (!res.ok) throw new ApiError(res.status, mensajeDeError(data, res.status))
  return data
}

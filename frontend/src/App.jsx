import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import Agenda from './pages/Agenda'
import Atender from './pages/Atender'
import Citas from './pages/Citas'
import Inicio from './pages/Inicio'
import Login from './pages/Login'
import Medicos from './pages/Medicos'
import PacienteDetalle from './pages/PacienteDetalle'
import Pacientes from './pages/Pacientes'
import Reportes from './pages/Reportes'
import Usuarios from './pages/Usuarios'

function Protegida({ roles, children }) {
  const { usuario, cargando } = useAuth()
  if (cargando) return <Loading />
  if (!usuario) return <Navigate to="/login" replace />
  if (roles && !roles.includes(usuario.rol)) return <Navigate to="/" replace />
  return children
}

export default function App() {
  const { usuario } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={usuario ? <Navigate to="/" replace /> : <Login />} />
      <Route
        element={
          <Protegida>
            <Layout />
          </Protegida>
        }
      >
        <Route index element={<Inicio />} />
        <Route path="pacientes" element={<Pacientes />} />
        <Route path="pacientes/:id" element={<PacienteDetalle />} />
        <Route path="citas" element={<Protegida roles={['admin', 'recepcionista']}><Citas /></Protegida>} />
        <Route path="agenda" element={<Protegida roles={['medico']}><Agenda /></Protegida>} />
        <Route path="citas/:id/atender" element={<Protegida roles={['medico']}><Atender /></Protegida>} />
        <Route path="reportes" element={<Protegida roles={['admin']}><Reportes /></Protegida>} />
        <Route path="medicos" element={<Protegida roles={['admin']}><Medicos /></Protegida>} />
        <Route path="usuarios" element={<Protegida roles={['admin']}><Usuarios /></Protegida>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

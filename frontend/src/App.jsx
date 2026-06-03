import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider, useSocket } from './context/SocketContext';
import { ToastContainer } from './components/Toast';
import { useToast } from './hooks/useToast';
import { LoginPage, RegisterPage } from './pages/Auth';
import { AdminDashboard, AdminUsuarios } from './pages/admin/AdminUsuarios';
import { AdminConcursos } from './pages/admin/AdminConcursos';
import { AdminConcursoDetalle } from './pages/admin/AdminConcursoDetalle';
import { FiscalLlamadas, FiscalPiezas, FiscalHistorial } from './pages/fiscalizador/FiscalPages';
import { FiscalMapa } from './pages/fiscalizador/FiscalMapa';
import { PescadorConcursos, PescadorLlamar, PescadorPosiciones, PescadorMisPiezas } from './pages/pescador/PescadorPages';

function ProtectedRoute({ children, roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.rol)) return <Navigate to="/login" replace />;
  return children;
}

function AppRoutes() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { toasts, show, dismiss } = useToast();

  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registro" element={<RegisterPage />} />

        {/* ADMIN */}
        <Route path="/admin" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
        <Route path="/admin/usuarios" element={<ProtectedRoute roles={['admin']}><AdminUsuarios /></ProtectedRoute>} />
        <Route path="/admin/concursos" element={<ProtectedRoute roles={['admin']}><AdminConcursos /></ProtectedRoute>} />
        <Route path="/admin/concursos/:id" element={<ProtectedRoute roles={['admin']}><AdminConcursoDetalle /></ProtectedRoute>} />

        {/* FISCALIZADOR */}
        <Route path="/fiscal" element={<ProtectedRoute roles={['fiscalizador','admin']}><FiscalLlamadas socket={socket} /></ProtectedRoute>} />
        <Route path="/fiscal/mapa" element={<ProtectedRoute roles={['fiscalizador','admin']}><FiscalMapa socket={socket} /></ProtectedRoute>} />
        <Route path="/fiscal/piezas" element={<ProtectedRoute roles={['fiscalizador','admin']}><FiscalPiezas /></ProtectedRoute>} />
        <Route path="/fiscal/historial" element={<ProtectedRoute roles={['fiscalizador','admin']}><FiscalHistorial /></ProtectedRoute>} />

        {/* PESCADOR */}
        <Route path="/pescador" element={<ProtectedRoute roles={['pescador']}><PescadorConcursos /></ProtectedRoute>} />
        <Route path="/pescador/llamar" element={<ProtectedRoute roles={['pescador']}><PescadorLlamar socket={socket} /></ProtectedRoute>} />
        <Route path="/pescador/posiciones" element={<ProtectedRoute roles={['pescador']}><PescadorPosiciones /></ProtectedRoute>} />
        <Route path="/pescador/mis-piezas" element={<ProtectedRoute roles={['pescador']}><PescadorMisPiezas /></ProtectedRoute>} />

        {/* Default redirect */}
        <Route path="/" element={
          !user ? <Navigate to="/login" /> :
          user.rol === 'admin' ? <Navigate to="/admin" /> :
          user.rol === 'fiscalizador' ? <Navigate to="/fiscal" /> :
          <Navigate to="/pescador" />
        } />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
      <ToastContainer toasts={toasts} dismiss={dismiss} />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <InnerApp />
      </AuthProvider>
    </BrowserRouter>
  );
}

function InnerApp() {
  const { user } = useAuth();
  return (
    <SocketProvider user={user}>
      <AppRoutes />
    </SocketProvider>
  );
}

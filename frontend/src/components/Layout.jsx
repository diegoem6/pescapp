import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const IconHome = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
);
const IconUsers = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);
const IconTrophy = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="8 21 12 17 16 21"/>
    <line x1="12" y1="17" x2="12" y2="11"/>
    <path d="M7 4H4a1 1 0 0 0-1 1v3a5 5 0 0 0 5 5 5 5 0 0 0 5-5V5a1 1 0 0 0-1-1h-3"/>
    <path d="M17 4h3a1 1 0 0 1 1 1v3a5 5 0 0 1-5 5 5 5 0 0 1-5-5V5a1 1 0 0 1 1-1h3"/>
  </svg>
);
const IconBell = ({ badge }) => (
  <span style={{ position: 'relative', display: 'inline-flex' }}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
    {badge > 0 && (
      <span style={{
        position:'absolute', top:-4, right:-6,
        background:'var(--red)', color:'#fff', borderRadius:'50%',
        width:16, height:16, fontSize:10, fontWeight:800,
        display:'flex', alignItems:'center', justifyContent:'center'
      }}>{badge > 9 ? '9+' : badge}</span>
    )}
  </span>
);
const IconFish = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M6.5 12C6.5 7 10 4 16 4c0 2.5-1 5-2.5 7 1.5 2 2.5 4.5 2.5 7-6 0-9.5-3-9.5-6z"/>
    <path d="M16 4l3-2M16 20l3 2"/>
    <circle cx="9" cy="12" r="1" fill="currentColor"/>
  </svg>
);
const IconMap = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/>
    <line x1="9" y1="3" x2="9" y2="18"/>
    <line x1="15" y1="6" x2="15" y2="21"/>
  </svg>
);
const IconLogout = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
    <polyline points="16 17 21 12 16 7"/>
    <line x1="21" y1="12" x2="9" y2="12"/>
  </svg>
);

export function Layout({ children, title, pendingCalls = 0 }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };

  const adminNav = [
    { to: '/admin', label: 'Inicio', icon: <IconHome /> },
    { to: '/admin/usuarios', label: 'Usuarios', icon: <IconUsers /> },
    { to: '/admin/concursos', label: 'Concursos', icon: <IconTrophy /> },
  ];

  const fiscNav = [
    { to: '/fiscal', label: 'Llamadas', icon: <IconBell badge={pendingCalls} /> },
    { to: '/fiscal/mapa', label: 'Mapa', icon: <IconMap /> },
    { to: '/fiscal/piezas', label: 'Piezas', icon: <IconFish /> },
    { to: '/fiscal/historial', label: 'Historial', icon: <IconUsers /> },
  ];

  const pescNav = [
    { to: '/pescador', label: 'Concursos', icon: <IconHome /> },
    { to: '/pescador/llamar', label: 'Llamar', icon: <IconBell badge={0} /> },
    { to: '/pescador/posiciones', label: 'Posiciones', icon: <IconTrophy /> },
    { to: '/pescador/mis-piezas', label: 'Mis Piezas', icon: <IconFish /> },
  ];

  const navItems = user?.rol === 'admin' ? adminNav : user?.rol === 'fiscalizador' ? fiscNav : pescNav;

  return (
    <div className="app-shell">
      <header className="app-header">
        <span className="logo">🎣 PescaApp</span>
        <span className="subtitle">{title || user?.nombre}</span>
        <button onClick={handleLogout} style={{ background:'none', border:'none', color:'var(--text-dim)', cursor:'pointer', padding:4 }}>
          <IconLogout />
        </button>
      </header>
      <main className="app-content">{children}</main>
      <nav className="bottom-nav">
        {navItems.map(item => (
          <NavLink key={item.to} to={item.to} end className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
            {item.icon}
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

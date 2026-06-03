import { useState, useEffect } from 'react';
import { Layout } from '../../components/Layout';
import api from '../../api';

// ──────────────────────────────────────────────
// DASHBOARD
// ──────────────────────────────────────────────
export function AdminDashboard() {
  const [stats, setStats] = useState({ concursos: 0, fiscalizadores: 0, pescadores: 0 });

  useEffect(() => {
    Promise.all([
      api.get('/concursos'),
      api.get('/users?rol=fiscalizador'),
      api.get('/users?rol=pescador'),
    ]).then(([c, f, p]) => {
      setStats({ concursos: c.data.length, fiscalizadores: f.data.length, pescadores: p.data.length });
    });
  }, []);

  const StatCard = ({ label, value, color }) => (
    <div className="card" style={{ textAlign:'center', borderColor: color, flex:1 }}>
      <div style={{ fontFamily:'var(--font-display)', fontSize:42, fontWeight:800, color }}>{value}</div>
      <div style={{ fontFamily:'var(--font-display)', fontSize:12, letterSpacing:'0.12em', textTransform:'uppercase', color:'var(--text-dim)', marginTop:4 }}>{label}</div>
    </div>
  );

  return (
    <Layout title="Administración">
      <h1 className="page-title">Panel <span>Admin</span></h1>
      <p className="page-sub">Resumen general del sistema</p>
      <div style={{ display:'flex', gap:10 }}>
        <StatCard label="Concursos" value={stats.concursos} color="var(--amber)" />
        <StatCard label="Fiscaliz." value={stats.fiscalizadores} color="var(--blue)" />
        <StatCard label="Pescadores" value={stats.pescadores} color="var(--green)" />
      </div>
    </Layout>
  );
}

// ──────────────────────────────────────────────
// USER MODAL
// ──────────────────────────────────────────────
function UserModal({ user, onClose, onSave, rol }) {
  const [form, setForm] = useState(user || { nombre:'', apellido:'', celular:'', email:'', password:'', rol: rol || 'fiscalizador', activo:true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const set = k => e => setForm(f => ({...f, [k]: e.target.value}));
  const setB = k => e => setForm(f => ({...f, [k]: e.target.checked}));

  const handleSave = async () => {
    setError(''); setLoading(true);
    try {
      if (user) {
        const { data } = await api.put(`/users/${user.id}`, form);
        onSave(data);
      } else {
        const { data } = await api.post('/users', form);
        onSave(data);
      }
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Error al guardar');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.7)', zIndex:500, display:'flex', alignItems:'flex-end' }} onClick={onClose}>
      <div style={{ background:'var(--bg2)', borderRadius:'12px 12px 0 0', padding:24, width:'100%', maxWidth:480, margin:'0 auto' }} onClick={e => e.stopPropagation()}>
        <h2 className="page-title" style={{ fontSize:20, marginBottom:16 }}>{user ? 'Editar' : 'Nuevo'} <span>Usuario</span></h2>
        {error && <div style={{ color:'var(--red)', fontSize:13, marginBottom:12 }}>{error}</div>}
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 12px' }}>
          <div className="form-group"><label className="form-label">Nombre</label>
            <input className="form-input" value={form.nombre} onChange={set('nombre')} /></div>
          <div className="form-group"><label className="form-label">Apellido</label>
            <input className="form-input" value={form.apellido} onChange={set('apellido')} /></div>
        </div>
        <div className="form-group"><label className="form-label">Email</label>
          <input className="form-input" type="email" value={form.email} onChange={set('email')} /></div>
        <div className="form-group"><label className="form-label">Celular</label>
          <input className="form-input" value={form.celular || ''} onChange={set('celular')} /></div>
        <div className="form-group"><label className="form-label">Password {user && '(dejar vacío para no cambiar)'}</label>
          <input className="form-input" type="password" value={form.password || ''} onChange={set('password')} /></div>
        {!user && (
          <div className="form-group"><label className="form-label">Rol</label>
            <select className="form-select" value={form.rol} onChange={set('rol')}>
              <option value="fiscalizador">Fiscalizador</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        )}
        {user && (
          <div className="form-group" style={{ display:'flex', alignItems:'center', gap:10 }}>
            <input type="checkbox" id="activo" checked={form.activo} onChange={setB('activo')} style={{ width:18, height:18 }} />
            <label htmlFor="activo" className="form-label" style={{ margin:0 }}>Usuario activo</label>
          </div>
        )}
        <div className="action-row">
          <button className="btn btn-secondary" onClick={onClose} style={{ flex:1 }}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={loading} style={{ flex:2 }}>
            {loading ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────
// USUARIOS PAGE
// ──────────────────────────────────────────────
export function AdminUsuarios() {
  const [users, setUsers] = useState([]);
  const [filtroRol, setFiltroRol] = useState('fiscalizador');
  const [modal, setModal] = useState(null); // null | 'new' | user obj
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await api.get(`/users${filtroRol ? `?rol=${filtroRol}` : ''}`);
    setUsers(data); setLoading(false);
  };

  useEffect(() => { load(); }, [filtroRol]);

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar usuario?')) return;
    await api.delete(`/users/${id}`);
    setUsers(u => u.filter(x => x.id !== id));
  };

  const handleSave = () => load();

  return (
    <Layout title="Usuarios">
      <h1 className="page-title">Usuarios</h1>
      <div style={{ display:'flex', gap:8, marginBottom:16, alignItems:'center' }}>
        <select className="form-select" value={filtroRol} onChange={e => setFiltroRol(e.target.value)} style={{ flex:1 }}>
          <option value="fiscalizador">Fiscalizadores</option>
          <option value="pescador">Pescadores</option>
          <option value="admin">Admins</option>
          <option value="">Todos</option>
        </select>
        {filtroRol !== 'pescador' && (
          <button className="btn btn-primary btn-sm" onClick={() => setModal('new')}>+ Nuevo</button>
        )}
      </div>

      {loading ? <div className="spinner" /> : (
        users.length === 0 ? <div className="empty-state">Sin usuarios</div> :
        users.map(u => (
          <div key={u.id} className="card" style={{ marginBottom:8 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
              <div>
                <div style={{ fontWeight:600 }}>{u.nombre} {u.apellido}</div>
                <div style={{ fontSize:13, color:'var(--text-dim)' }}>{u.email}</div>
                {u.embarcacion && <div style={{ fontSize:12, color:'var(--text-muted)', marginTop:2 }}>⛵ {u.embarcacion} · {u.tripulantes} trip.</div>}
                {u.celular && <div style={{ fontSize:12, color:'var(--text-muted)' }}>📱 {u.celular}</div>}
              </div>
              <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-end', gap:6 }}>
                <span className={`badge ${u.activo ? 'badge-admitido' : 'badge-rechazado'}`}>{u.activo ? 'Activo' : 'Inactivo'}</span>
                <div style={{ display:'flex', gap:6 }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => setModal(u)}>Editar</button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(u.id)}>×</button>
                </div>
              </div>
            </div>
          </div>
        ))
      )}

      {modal && (
        <UserModal
          user={modal === 'new' ? null : modal}
          rol={filtroRol}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}
    </Layout>
  );
}

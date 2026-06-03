import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/Layout';
import api from '../../api';

function ConcursoModal({ concurso, onClose, onSave }) {
  const [form, setForm] = useState(concurso ? {
    nombre: concurso.nombre,
    descripcion: concurso.descripcion || '',
    fecha_inicio: concurso.fecha_inicio ? concurso.fecha_inicio.slice(0,16) : '',
    fecha_fin: concurso.fecha_fin ? concurso.fecha_fin.slice(0,16) : '',
    activo: concurso.activo
  } : { nombre:'', descripcion:'', fecha_inicio:'', fecha_fin:'', activo:true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = k => e => setForm(f => ({...f, [k]: e.target.value}));

  const handleSave = async () => {
    setError(''); setLoading(true);
    try {
      if (concurso) {
        const { data } = await api.put(`/concursos/${concurso.id}`, form);
        onSave(data);
      } else {
        const { data } = await api.post('/concursos', form);
        onSave(data);
      }
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Error');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.7)', zIndex:500, display:'flex', alignItems:'flex-end' }} onClick={onClose}>
      <div style={{ background:'var(--bg2)', borderRadius:'12px 12px 0 0', padding:24, width:'100%', maxWidth:480, margin:'0 auto' }} onClick={e => e.stopPropagation()}>
        <h2 className="page-title" style={{ fontSize:20, marginBottom:16 }}>{concurso ? 'Editar' : 'Nuevo'} <span>Concurso</span></h2>
        {error && <div style={{ color:'var(--red)', fontSize:13, marginBottom:12 }}>{error}</div>}
        <div className="form-group"><label className="form-label">Nombre</label>
          <input className="form-input" value={form.nombre} onChange={set('nombre')} /></div>
        <div className="form-group"><label className="form-label">Descripción</label>
          <textarea className="form-textarea" value={form.descripcion} onChange={set('descripcion')} /></div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 12px' }}>
          <div className="form-group"><label className="form-label">Inicio</label>
            <input className="form-input" type="datetime-local" value={form.fecha_inicio} onChange={set('fecha_inicio')} /></div>
          <div className="form-group"><label className="form-label">Fin</label>
            <input className="form-input" type="datetime-local" value={form.fecha_fin} onChange={set('fecha_fin')} /></div>
        </div>
        <div className="form-group" style={{ display:'flex', alignItems:'center', gap:10 }}>
          <input type="checkbox" id="activo_c" checked={form.activo} onChange={e => setForm(f => ({...f, activo: e.target.checked}))} style={{ width:18, height:18 }} />
          <label htmlFor="activo_c" className="form-label" style={{ margin:0 }}>Concurso activo</label>
        </div>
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

export function AdminConcursos() {
  const [concursos, setConcursos] = useState([]);
  const [modal, setModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    const { data } = await api.get('/concursos');
    setConcursos(data); setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar concurso?')) return;
    await api.delete(`/concursos/${id}`);
    setConcursos(c => c.filter(x => x.id !== id));
  };

  const fmt = (d) => d ? new Date(d).toLocaleDateString('es-UY', { day:'2-digit', month:'short', year:'numeric' }) : '—';

  return (
    <Layout title="Concursos">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
        <h1 className="page-title">Concursos</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setModal('new')}>+ Nuevo</button>
      </div>

      {loading ? <div className="spinner" /> : (
        concursos.length === 0 ? <div className="empty-state">Sin concursos creados</div> :
        concursos.map(c => (
          <div key={c.id} className="card" style={{ marginBottom:8, borderLeft: c.activo ? '3px solid var(--amber)' : '3px solid var(--border)' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
              <div style={{ flex:1 }}>
                <div className="card-title" style={{ fontSize:15 }}>{c.nombre}</div>
                <div style={{ fontSize:12, color:'var(--text-muted)' }}>{fmt(c.fecha_inicio)} → {fmt(c.fecha_fin)}</div>
                {c.descripcion && <div style={{ fontSize:13, color:'var(--text-dim)', marginTop:4 }}>{c.descripcion}</div>}
              </div>
              <span className={`badge ${c.activo ? 'badge-admitido' : 'badge-rechazado'}`} style={{ marginLeft:8 }}>
                {c.activo ? 'Activo' : 'Inactivo'}
              </span>
            </div>
            <div className="action-row">
              <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/admin/concursos/${c.id}`)}>Gestionar</button>
              <button className="btn btn-secondary btn-sm" onClick={() => setModal(c)}>Editar</button>
              <button className="btn btn-danger btn-sm" onClick={() => handleDelete(c.id)}>Eliminar</button>
            </div>
          </div>
        ))
      )}

      {modal && (
        <ConcursoModal
          concurso={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onSave={load}
        />
      )}
    </Layout>
  );
}

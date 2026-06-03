import { useState, useEffect, useRef, useCallback } from 'react';
import { Layout } from '../../components/Layout';
import api from '../../api';

// ──────────────────────────────────────────────
// LLAMADAS (real-time alerts)
// ──────────────────────────────────────────────
export function FiscalLlamadas({ socket }) {
  const [concursos, setConcursos] = useState([]);
  const [concursoId, setConcursoId] = useState('');
  const [llamadas, setLlamadas] = useState([]);
  const [miActiva, setMiActiva] = useState(null);
  const [alarmActive, setAlarmActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [finalizando, setFinalizando] = useState(false);
  const prevConcursoRef = useRef('');

  useEffect(() => {
    api.get('/concursos').then(({ data }) => {
      const activos = data.filter(c => c.activo);
      setConcursos(activos);
      if (activos.length) setConcursoId(activos[0].id);
    });
  }, []);

  const loadLlamadas = useCallback(async (cid) => {
    if (!cid) return;
    setLoading(true);
    const [{ data: pendientes }, { data: activa }] = await Promise.all([
      api.get(`/llamadas?concurso_id=${cid}`),
      api.get(`/llamadas/mi-activa?concurso_id=${cid}`),
    ]);
    setLlamadas(pendientes);
    setAlarmActive(pendientes.length > 0);
    setMiActiva(activa);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!concursoId) return;
    if (prevConcursoRef.current && socket) {
      socket.emit('leave_concurso', prevConcursoRef.current);
    }
    prevConcursoRef.current = concursoId;
    loadLlamadas(concursoId);
    if (socket) {
      socket.emit('join_concurso', concursoId);
      socket.on('nueva_llamada', (l) => {
        setLlamadas(prev => {
          if (prev.find(x => x.id === l.id)) return prev;
          return [...prev, l];
        });
        setAlarmActive(true);
        if (navigator.vibrate) navigator.vibrate([300, 100, 300]);
      });
      socket.on('llamada_tomada', ({ llamada_id }) => {
        setLlamadas(prev => {
          const next = prev.filter(x => x.id !== llamada_id);
          if (!next.length) setAlarmActive(false);
          return next;
        });
      });
      socket.on('llamada_cancelada', ({ llamada_id }) => {
        setLlamadas(prev => {
          const next = prev.filter(x => x.id !== llamada_id);
          if (!next.length) setAlarmActive(false);
          return next;
        });
      });
    }
    return () => {
      if (socket) {
        socket.off('nueva_llamada');
        socket.off('llamada_tomada');
        socket.off('llamada_cancelada');
      }
    };
  }, [concursoId, socket, loadLlamadas]);

  const tomar = async (llamadaId) => {
    try {
      await api.patch(`/llamadas/${llamadaId}/tomar`);
      setLlamadas(prev => {
        const next = prev.filter(x => x.id !== llamadaId);
        if (!next.length) setAlarmActive(false);
        return next;
      });
      // Recargar para obtener datos completos de la llamada activa
      const { data: activa } = await api.get(`/llamadas/mi-activa?concurso_id=${concursoId}`);
      setMiActiva(activa);
    } catch (err) {
      alert(err.response?.data?.error || 'Error');
    }
  };

  const finalizar = async () => {
    if (!miActiva) return;
    setFinalizando(true);
    try {
      await api.patch(`/llamadas/${miActiva.id}/finalizar`);
      setMiActiva(null);
    } catch (err) {
      alert(err.response?.data?.error || 'Error al finalizar');
    } finally {
      setFinalizando(false);
    }
  };

  const fmt = (d) => new Date(d).toLocaleTimeString('es-UY', { hour:'2-digit', minute:'2-digit' });

  return (
    <Layout title="Llamadas" pendingCalls={llamadas.length}>
      {alarmActive && <div className="alarm-overlay" />}

      {concursos.length > 0 && (
        <select className="form-select" value={concursoId} onChange={e => setConcursoId(e.target.value)} style={{ marginBottom:16 }}>
          {concursos.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      )}

      {/* Llamada activa del fiscalizador */}
      {miActiva && (
        <div className="card" style={{ marginBottom:16, borderLeft:'4px solid var(--blue)', background:'rgba(88,166,255,0.06)' }}>
          <div style={{ fontFamily:'var(--font-display)', fontSize:12, letterSpacing:'0.1em', textTransform:'uppercase', color:'var(--blue)', marginBottom:8 }}>
            En fiscalización
          </div>
          <div style={{ fontFamily:'var(--font-display)', fontSize:18, fontWeight:800, color:'var(--text)', marginBottom:2 }}>
            ⛵ {miActiva.embarcacion || `${miActiva.pescador_nombre} ${miActiva.pescador_apellido}`}
          </div>
          <div style={{ fontSize:13, color:'var(--text-dim)', marginBottom:2 }}>
            {miActiva.pescador_nombre} {miActiva.pescador_apellido}
          </div>
          {miActiva.celular && <div style={{ fontSize:12, color:'var(--text-muted)' }}>📱 {miActiva.celular}</div>}
          {miActiva.lat != null && miActiva.lon != null && (
            <a
              href={`https://www.google.com/maps?q=${miActiva.lat},${miActiva.lon}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ display:'inline-block', marginTop:4, marginBottom:10, fontSize:12, color:'var(--blue)', textDecoration:'none' }}
            >
              📍 Ver ubicación en mapa
            </a>
          )}
          {(!miActiva.lat || !miActiva.lon) && <div style={{ marginBottom:10 }} />}
          <button
            className="btn btn-primary btn-block"
            onClick={finalizar}
            disabled={finalizando}
            style={{ background:'var(--green)', borderColor:'var(--green)' }}
          >
            {finalizando ? 'Finalizando...' : '✓ Finalizar fiscalización'}
          </button>
        </div>
      )}

      <h1 className="page-title">
        {alarmActive ? '🚨 ' : ''}<span>{llamadas.length}</span> Llamada{llamadas.length !== 1 ? 's' : ''} Pendiente{llamadas.length !== 1 ? 's' : ''}
      </h1>
      <p className="page-sub">
        {alarmActive ? 'Hay pescadores esperando fiscalización' : 'Sin llamadas pendientes'}
      </p>

      {loading ? <div className="spinner" /> : (
        llamadas.length === 0
          ? <div className="empty-state" style={{ paddingTop:60 }}>
              <span style={{ fontSize:48, display:'block', marginBottom:8 }}>🎣</span>
              Todo tranquilo por ahora
            </div>
          : llamadas.map((l, idx) => (
            <div key={l.id} className="card" style={{
              marginBottom:10,
              borderLeft: '4px solid var(--red)',
              animation: idx === 0 ? 'pulse-red 2s infinite' : 'none'
            }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                <div>
                  <div style={{ fontFamily:'var(--font-display)', fontSize:18, fontWeight:800, color:'var(--text)' }}>
                    ⛵ {l.embarcacion || `${l.pescador_nombre} ${l.pescador_apellido}`}
                  </div>
                  <div style={{ fontSize:14, color:'var(--text-dim)', marginTop:2 }}>
                    {l.pescador_nombre} {l.pescador_apellido}
                  </div>
                  {l.celular && <div style={{ fontSize:13, color:'var(--text-muted)' }}>📱 {l.celular}</div>}
                  <div style={{ fontSize:12, color:'var(--text-muted)', marginTop:4 }}>Llamó a las {fmt(l.created_at)}</div>
                  {l.lat != null && l.lon != null && (
                    <a
                      href={`https://www.google.com/maps?q=${l.lat},${l.lon}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display:'inline-block', marginTop:6, fontSize:12, color:'var(--blue)', textDecoration:'none' }}
                    >
                      📍 Ver ubicación
                    </a>
                  )}
                </div>
                <span className="badge badge-rechazado" style={{ fontSize:12 }}>Urgente</span>
              </div>
              <button className="btn btn-primary btn-block" onClick={() => tomar(l.id)} disabled={!!miActiva}>
                {miActiva ? 'Ya tenés una fiscalización activa' : 'Tomar llamada → Ir a la lancha'}
              </button>
            </div>
          ))
      )}
    </Layout>
  );
}

// ──────────────────────────────────────────────
// PIEZAS
// ──────────────────────────────────────────────
function PiezaModal({ pescadorId, concursoId, pieza, onClose, onSave }) {
  const [form, setForm] = useState(pieza || { especie:'boga', tamanio:'', observaciones:'' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const set = k => e => setForm(f => ({...f, [k]: e.target.value}));

  const handleSave = async () => {
    setError(''); setLoading(true);
    try {
      if (pieza) {
        const { data } = await api.put(`/piezas/${pieza.id}`, form);
        onSave(data);
      } else {
        const { data } = await api.post('/piezas', { ...form, pescador_id: pescadorId, concurso_id: concursoId });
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
        <h2 className="page-title" style={{ fontSize:20, marginBottom:16 }}>{pieza ? 'Editar' : 'Nueva'} <span>Pieza</span></h2>
        {error && <div style={{ color:'var(--red)', fontSize:13, marginBottom:12 }}>{error}</div>}
        <div className="form-group"><label className="form-label">Especie</label>
          <input className="form-input" value={form.especie} onChange={set('especie')} /></div>
        <div className="form-group"><label className="form-label">Tamaño (cm)</label>
          <input className="form-input" type="number" min={1} max={200} step={0.1} value={form.tamanio} onChange={set('tamanio')} />
          {form.tamanio && Number(form.tamanio) < 40 && (
            <div style={{ color:'var(--red)', fontSize:12, marginTop:4 }}>⚠ Menor a 40 cm — no válida para ranking</div>
          )}
        </div>
        <div className="form-group"><label className="form-label">Observaciones (opcional)</label>
          <textarea className="form-textarea" value={form.observaciones} onChange={set('observaciones')} placeholder="Ej: pez muy activo, sin lesiones..." /></div>
        <div className="action-row">
          <button className="btn btn-secondary" onClick={onClose} style={{ flex:1 }}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={loading || !form.tamanio} style={{ flex:2 }}>
            {loading ? 'Guardando...' : 'Guardar Pieza'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function FiscalPiezas() {
  const [concursos, setConcursos] = useState([]);
  const [concursoId, setConcursoId] = useState('');
  const [pescadores, setPescadores] = useState([]);
  const [pescadorId, setPescadorId] = useState('');
  const [piezas, setPiezas] = useState([]);
  const [modal, setModal] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/concursos').then(({ data }) => {
      const activos = data.filter(c => c.activo);
      setConcursos(activos);
      if (activos.length) setConcursoId(activos[0].id);
    });
  }, []);

  useEffect(() => {
    if (!concursoId) return;
    api.get(`/concursos/${concursoId}/inscripciones?estado=admitido`).then(({ data }) => {
      setPescadores(data);
      if (data.length) setPescadorId(data[0].pescador_id);
      else setPescadorId('');
    });
  }, [concursoId]);

  useEffect(() => {
    if (!concursoId || !pescadorId) { setPiezas([]); return; }
    setLoading(true);
    api.get(`/piezas?concurso_id=${concursoId}&pescador_id=${pescadorId}`)
      .then(({ data }) => setPiezas(data))
      .finally(() => setLoading(false));
  }, [concursoId, pescadorId]);

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar pieza?')) return;
    await api.delete(`/piezas/${id}`);
    setPiezas(p => p.filter(x => x.id !== id));
  };

  const handleSave = (p) => {
    if (modal?.id) setPiezas(prev => prev.map(x => x.id === p.id ? p : x));
    else setPiezas(prev => [p, ...prev]);
  };

  const pescActual = pescadores.find(p => p.pescador_id === pescadorId);

  return (
    <Layout title="Fiscalizar">
      <h1 className="page-title">Registrar <span>Piezas</span></h1>

      <div className="form-group">
        <label className="form-label">Concurso</label>
        <select className="form-select" value={concursoId} onChange={e => setConcursoId(e.target.value)}>
          {concursos.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </div>

      <div className="form-group">
        <label className="form-label">Pescador</label>
        <select className="form-select" value={pescadorId} onChange={e => setPescadorId(e.target.value)}>
          {pescadores.length === 0
            ? <option value="">Sin pescadores admitidos</option>
            : pescadores.map(p => <option key={p.pescador_id} value={p.pescador_id}>{p.nombre} {p.apellido} — {p.embarcacion}</option>)}
        </select>
      </div>

      {pescActual && (
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
          <span style={{ fontFamily:'var(--font-display)', fontSize:13, color:'var(--text-dim)', letterSpacing:'0.06em', textTransform:'uppercase' }}>
            {piezas.filter(p => p.tamanio >= 40).length} piezas válidas · {piezas.reduce((s,p) => s + (p.tamanio >= 40 ? Number(p.tamanio) : 0), 0)} cm
          </span>
          <button className="btn btn-primary btn-sm" onClick={() => setModal({})}>+ Pieza</button>
        </div>
      )}

      {loading ? <div className="spinner" /> : (
        piezas.length === 0 ? <div className="empty-state">Sin piezas registradas</div> :
        piezas.map(p => (
          <div key={p.id} className="card" style={{ marginBottom:8, borderLeft: `3px solid ${p.tamanio >= 40 ? 'var(--green)' : 'var(--red)'}` }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <span style={{ fontFamily:'var(--font-display)', fontSize:22, fontWeight:800, color: p.tamanio >= 40 ? 'var(--green)' : 'var(--red)' }}>
                  {p.tamanio} cm
                </span>
                <span style={{ marginLeft:8, fontSize:13, color:'var(--text-dim)' }}>{p.especie}</span>
                {p.tamanio < 40 && <span className="badge badge-rechazado" style={{ marginLeft:8, fontSize:10 }}>No válida</span>}
                {p.observaciones && <div style={{ fontSize:12, color:'var(--text-muted)', marginTop:2 }}>"{p.observaciones}"</div>}
              </div>
              <div style={{ display:'flex', gap:6 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => setModal(p)}>Editar</button>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p.id)}>×</button>
              </div>
            </div>
          </div>
        ))
      )}

      {modal !== null && (
        <PiezaModal
          pescadorId={pescadorId}
          concursoId={concursoId}
          pieza={modal?.id ? modal : null}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}
    </Layout>
  );
}

// ──────────────────────────────────────────────
// HISTORIAL
// ──────────────────────────────────────────────
export function FiscalHistorial() {
  const [concursos, setConcursos] = useState([]);
  const [concursoId, setConcursoId] = useState('');
  const [historial, setHistorial] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/concursos').then(({ data }) => {
      setConcursos(data);
      if (data.length) setConcursoId(data[0].id);
    });
  }, []);

  useEffect(() => {
    if (!concursoId) return;
    setLoading(true);
    api.get(`/llamadas/historial?concurso_id=${concursoId}`)
      .then(({ data }) => setHistorial(data))
      .finally(() => setLoading(false));
  }, [concursoId]);

  const fmt = (d) => new Date(d).toLocaleString('es-UY', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' });

  return (
    <Layout title="Historial">
      <h1 className="page-title">Mi <span>Historial</span></h1>
      <select className="form-select" value={concursoId} onChange={e => setConcursoId(e.target.value)} style={{ marginBottom:16 }}>
        {concursos.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
      </select>

      {loading ? <div className="spinner" /> : (
        historial.length === 0 ? <div className="empty-state">Sin llamadas tomadas</div> :
        historial.map(h => (
          <div key={h.id} className="card" style={{ marginBottom:8 }}>
            <div style={{ fontWeight:600 }}>⛵ {h.embarcacion}</div>
            <div style={{ fontSize:13, color:'var(--text-dim)' }}>{h.pescador_nombre} {h.pescador_apellido}</div>
            <div style={{ display:'flex', justifyContent:'space-between', marginTop:6 }}>
              <span className={`badge ${h.estado === 'tomada' ? 'badge-tomada' : 'badge-pending'}`}>{h.estado}</span>
              <span style={{ fontSize:12, color:'var(--text-muted)' }}>{fmt(h.created_at)}</span>
            </div>
          </div>
        ))
      )}
    </Layout>
  );
}

import { useState, useEffect, useRef } from 'react';
import { Layout } from '../../components/Layout';
import api from '../../api';
import { useAuth } from '../../context/AuthContext';

// ──────────────────────────────────────────────
// CONCURSOS (inscripción)
// ──────────────────────────────────────────────
export function PescadorConcursos() {
  const [concursos, setConcursos] = useState([]);
  const [inscripciones, setInscripciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inscribiendo, setInscribiendo] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/concursos'),
      api.get('/concursos/mis/inscripciones')
    ]).then(([c, i]) => {
      setConcursos(c.data.filter(x => x.activo));
      setInscripciones(i.data);
      setLoading(false);
    });
  }, []);

  const inscribirse = async (cid) => {
    setInscribiendo(cid);
    try {
      const { data } = await api.post(`/concursos/${cid}/inscripciones`);
      setInscripciones(prev => [...prev, { concurso_id: cid, estado: data.estado }]);
    } catch (err) {
      alert(err.response?.data?.error || 'Error');
    } finally { setInscribiendo(''); }
  };

  const getInsc = (cid) => inscripciones.find(i => i.concurso_id === cid);

  const badgeClass = (e) => e === 'admitido' ? 'badge-admitido' : e === 'rechazado' ? 'badge-rechazado' : 'badge-pending';

  const fmt = (d) => d ? new Date(d).toLocaleDateString('es-UY', { day:'2-digit', month:'short' }) : '—';

  return (
    <Layout title="Concursos">
      <h1 className="page-title">Concursos <span>Activos</span></h1>
      <p className="page-sub">Inscribite a un concurso para participar</p>

      {loading ? <div className="spinner" /> : (
        concursos.length === 0
          ? <div className="empty-state">No hay concursos disponibles</div>
          : concursos.map(c => {
            const insc = getInsc(c.id);
            return (
              <div key={c.id} className="card" style={{ marginBottom:10, borderLeft:'3px solid var(--amber)' }}>
                <div className="card-title">{c.nombre}</div>
                {c.descripcion && <div className="card-sub">{c.descripcion}</div>}
                <div style={{ fontSize:12, color:'var(--text-muted)', marginBottom:10 }}>
                  📅 {fmt(c.fecha_inicio)} → {fmt(c.fecha_fin)}
                </div>
                {insc
                  ? <span className={`badge ${badgeClass(insc.estado)}`} style={{ fontSize:13 }}>
                      {insc.estado === 'pendiente' ? '⏳ Solicitud pendiente' :
                       insc.estado === 'admitido' ? '✓ Admitido' : '✕ Rechazado'}
                    </span>
                  : <button className="btn btn-primary btn-sm" disabled={inscribiendo === c.id}
                      onClick={() => inscribirse(c.id)}>
                      {inscribiendo === c.id ? 'Inscribiendo...' : 'Inscribirme'}
                    </button>
                }
              </div>
            );
          })
      )}
    </Layout>
  );
}

// ──────────────────────────────────────────────
// LLAMAR A FISCALIZADOR
// ──────────────────────────────────────────────
function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocalización no disponible'));
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 8000 });
  });
}

export function PescadorLlamar({ socket }) {
  const [concursos, setConcursos] = useState([]);
  const [concursoId, setConcursoId] = useState('');
  const [llamada, setLlamada] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [geoError, setGeoError] = useState('');
  const { user } = useAuth();
  const locationIntervalRef = useRef(null);

  useEffect(() => {
    api.get('/concursos/mis/inscripciones').then(({ data }) => {
      const admitidas = data.filter(i => i.estado === 'admitido');
      setConcursos(admitidas);
      if (admitidas.length) setConcursoId(admitidas[0].concurso_id);
    });
  }, []);

  // Compartir ubicación periódicamente via socket
  useEffect(() => {
    if (!concursoId || !socket) return;

    const emitirUbicacion = () => {
      getPosition().then(pos => {
        socket.emit('ubicacion_pescador', {
          concurso_id: concursoId,
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          embarcacion: user?.embarcacion || '',
        });
        setGeoError('');
      }).catch(() => {
        setGeoError('Sin acceso a ubicación');
      });
    };

    emitirUbicacion();
    locationIntervalRef.current = setInterval(emitirUbicacion, 15000);
    return () => clearInterval(locationIntervalRef.current);
  }, [concursoId, socket, user]);

  useEffect(() => {
    if (!concursoId) { setChecking(false); return; }
    setChecking(true);
    api.get(`/llamadas/mi-llamada?concurso_id=${concursoId}`)
      .then(({ data }) => setLlamada(data))
      .finally(() => setChecking(false));

    if (socket) {
      socket.emit('join_concurso', concursoId);
      socket.on('llamada_tomada', ({ llamada_id }) => {
        setLlamada(prev => prev?.id === llamada_id ? { ...prev, estado: 'tomada' } : prev);
      });
      socket.on('llamada_finalizada', ({ llamada_id }) => {
        setLlamada(prev => prev?.id === llamada_id ? null : prev);
      });
    }
    return () => {
      if (socket) {
        socket.off('llamada_tomada');
        socket.off('llamada_finalizada');
      }
    };
  }, [concursoId, socket]);

  const llamar = async () => {
    setLoading(true);
    try {
      let lat = null, lon = null;
      try {
        const pos = await getPosition();
        lat = pos.coords.latitude;
        lon = pos.coords.longitude;
      } catch (_) { /* continuar sin ubicación */ }

      const { data } = await api.post('/llamadas', { concurso_id: concursoId, lat, lon });
      setLlamada(data);
    } catch (err) {
      alert(err.response?.data?.error || 'Error');
    } finally { setLoading(false); }
  };

  const cancelar = async () => {
    if (!llamada) return;
    setLoading(true);
    try {
      await api.patch(`/llamadas/${llamada.id}/cancelar`);
      setLlamada(null);
    } catch (err) {
      alert(err.response?.data?.error || 'Error al cancelar');
    } finally { setLoading(false); }
  };

  if (concursos.length === 0) return (
    <Layout title="Llamar">
      <div className="empty-state" style={{ paddingTop:80 }}>
        <span style={{ fontSize:48, display:'block', marginBottom:12 }}>⛵</span>
        No estás admitido en ningún concurso activo
      </div>
    </Layout>
  );

  const isPendiente = llamada?.estado === 'pendiente';
  const isTomada = llamada?.estado === 'tomada';

  return (
    <Layout title="Llamar Fiscalizador">
      <h1 className="page-title">Llamar a <span>Fiscalizador</span></h1>
      <p className="page-sub">Presioná cuando tengas peces para fiscalizar</p>

      <select className="form-select" value={concursoId} onChange={e => setConcursoId(e.target.value)} style={{ marginBottom:24 }}>
        {concursos.map(c => <option key={c.concurso_id} value={c.concurso_id}>{c.nombre}</option>)}
      </select>

      {checking ? <div className="spinner" /> : (
        <>
          {isTomada && (
            <div className="card" style={{ marginBottom:16, borderColor:'var(--blue)', background:'rgba(88,166,255,0.06)', textAlign:'center' }}>
              <div style={{ fontSize:36, marginBottom:8 }}>🚤</div>
              <div style={{ fontFamily:'var(--font-display)', fontSize:20, fontWeight:800, color:'var(--blue)' }}>
                Fiscalizador en camino
              </div>
              {llamada.fiscalizador_nombre && (
                <div style={{ fontSize:14, color:'var(--text-dim)', marginTop:4 }}>
                  {llamada.fiscalizador_nombre} está yendo a tu lancha
                </div>
              )}
            </div>
          )}

          {isPendiente && (
            <div className="card" style={{ marginBottom:16, borderColor:'var(--amber)', background:'var(--amber-glow)', textAlign:'center' }}>
              <div style={{ fontFamily:'var(--font-display)', fontSize:18, fontWeight:800, color:'var(--amber)', marginBottom:4 }}>
                ⏳ Esperando fiscalizador...
              </div>
              <div style={{ fontSize:13, color:'var(--text-dim)' }}>Tu llamada está activa. Un fiscalizador la tomará pronto.</div>
            </div>
          )}

          <div style={{ marginTop: isPendiente || isTomada ? 8 : 40, textAlign:'center' }}>
            {!isPendiente && !isTomada ? (
              <>
                {geoError && <div style={{ fontSize:12, color:'var(--text-muted)', marginBottom:8 }}>⚠ {geoError} — la llamada se enviará sin ubicación</div>}
                <button className="btn-llamar" onClick={llamar} disabled={loading}>
                  {loading ? 'Llamando...' : '🎣 Llamar Fiscalizador'}
                </button>
              </>
            ) : isPendiente ? (
              <button className="btn btn-secondary btn-lg" onClick={cancelar} disabled={loading}>
                Cancelar llamada
              </button>
            ) : null}
          </div>
        </>
      )}
    </Layout>
  );
}

// ──────────────────────────────────────────────
// POSICIONES
// ──────────────────────────────────────────────
export function PescadorPosiciones() {
  const { user } = useAuth();
  const [concursos, setConcursos] = useState([]);
  const [concursoId, setConcursoId] = useState('');
  const [posiciones, setPosiciones] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/concursos/mis/inscripciones').then(({ data }) => {
      const admitidas = data.filter(i => i.estado === 'admitido');
      setConcursos(admitidas);
      if (admitidas.length) setConcursoId(admitidas[0].concurso_id);
    });
  }, []);

  useEffect(() => {
    if (!concursoId) return;
    setLoading(true);
    api.get(`/concursos/${concursoId}/posiciones`)
      .then(({ data }) => setPosiciones(data))
      .finally(() => setLoading(false));
  }, [concursoId]);

  const medals = ['🥇', '🥈', '🥉'];

  return (
    <Layout title="Posiciones">
      <h1 className="page-title">Tabla de <span>Posiciones</span></h1>
      <select className="form-select" value={concursoId} onChange={e => setConcursoId(e.target.value)} style={{ marginBottom:16 }}>
        {concursos.map(c => <option key={c.concurso_id} value={c.concurso_id}>{c.nombre}</option>)}
      </select>

      {loading ? <div className="spinner" /> : (
        posiciones.length === 0
          ? <div className="empty-state">Sin datos de posiciones</div>
          : (
            <div style={{ overflowX:'auto' }}>
              <table className="posiciones-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Pescador</th>
                    <th style={{ textAlign:'right' }}>Piezas</th>
                    <th style={{ textAlign:'right' }}>Total cm</th>
                    <th style={{ textAlign:'right' }}>Max cm</th>
                  </tr>
                </thead>
                <tbody>
                  {posiciones.map((p, i) => {
                    const isMe = p.pescador_id === user.id;
                    return (
                      <tr key={p.pescador_id} style={{ background: isMe ? 'rgba(240,165,0,0.06)' : 'transparent' }}>
                        <td className="rank">{medals[i] || i+1}</td>
                        <td>
                          <div style={{ fontWeight: isMe ? 700 : 400, color: isMe ? 'var(--amber)' : 'var(--text)' }}>
                            {p.nombre} {p.apellido}
                            {isMe && <span style={{ fontSize:10, marginLeft:4, color:'var(--amber)' }}>· vos</span>}
                          </div>
                          <div style={{ fontSize:11, color:'var(--text-muted)' }}>⛵ {p.embarcacion}</div>
                        </td>
                        <td style={{ textAlign:'right', fontFamily:'var(--font-display)', fontSize:18, fontWeight:800, color:'var(--green)' }}>{p.piezas_validas}</td>
                        <td style={{ textAlign:'right', fontFamily:'var(--font-display)', fontSize:15, color:'var(--text-dim)' }}>{Number(p.total_cm).toFixed(0)}</td>
                        <td style={{ textAlign:'right', fontFamily:'var(--font-display)', fontSize:15, color:'var(--text-muted)' }}>{Number(p.pieza_max).toFixed(0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
      )}
    </Layout>
  );
}

// ──────────────────────────────────────────────
// MIS PIEZAS
// ──────────────────────────────────────────────
export function PescadorMisPiezas() {
  const [concursos, setConcursos] = useState([]);
  const [concursoId, setConcursoId] = useState('');
  const [piezas, setPiezas] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/concursos/mis/inscripciones').then(({ data }) => {
      const admitidas = data.filter(i => i.estado === 'admitido');
      setConcursos(admitidas);
      if (admitidas.length) setConcursoId(admitidas[0].concurso_id);
    });
  }, []);

  useEffect(() => {
    if (!concursoId) return;
    setLoading(true);
    api.get(`/piezas/mis?concurso_id=${concursoId}`)
      .then(({ data }) => setPiezas(data))
      .finally(() => setLoading(false));
  }, [concursoId]);

  const validas = piezas.filter(p => p.tamanio >= 40);
  const totalCm = validas.reduce((s, p) => s + Number(p.tamanio), 0);

  return (
    <Layout title="Mis Piezas">
      <h1 className="page-title">Mis <span>Piezas</span></h1>
      <select className="form-select" value={concursoId} onChange={e => setConcursoId(e.target.value)} style={{ marginBottom:12 }}>
        {concursos.map(c => <option key={c.concurso_id} value={c.concurso_id}>{c.nombre}</option>)}
      </select>

      {concursoId && (
        <div style={{ display:'flex', gap:8, marginBottom:16 }}>
          <div className="card" style={{ flex:1, textAlign:'center', padding:12 }}>
            <div style={{ fontFamily:'var(--font-display)', fontSize:32, fontWeight:800, color:'var(--green)' }}>{validas.length}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-display)', letterSpacing:'0.1em', textTransform:'uppercase' }}>Válidas</div>
          </div>
          <div className="card" style={{ flex:1, textAlign:'center', padding:12 }}>
            <div style={{ fontFamily:'var(--font-display)', fontSize:32, fontWeight:800, color:'var(--amber)' }}>{totalCm.toFixed(0)}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-display)', letterSpacing:'0.1em', textTransform:'uppercase' }}>Total cm</div>
          </div>
          <div className="card" style={{ flex:1, textAlign:'center', padding:12 }}>
            <div style={{ fontFamily:'var(--font-display)', fontSize:32, fontWeight:800, color:'var(--blue)' }}>{piezas.length}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-display)', letterSpacing:'0.1em', textTransform:'uppercase' }}>Total</div>
          </div>
        </div>
      )}

      {loading ? <div className="spinner" /> : (
        piezas.length === 0 ? <div className="empty-state">Sin piezas registradas aún</div> :
        piezas.map(p => (
          <div key={p.id} className="card" style={{ marginBottom:8, borderLeft:`3px solid ${p.tamanio >= 40 ? 'var(--green)' : 'var(--red)'}` }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <span style={{ fontFamily:'var(--font-display)', fontSize:24, fontWeight:800, color: p.tamanio >= 40 ? 'var(--green)' : 'var(--red)' }}>
                  {p.tamanio} cm
                </span>
                <span style={{ marginLeft:8, fontSize:13, color:'var(--text-dim)' }}>{p.especie}</span>
                {p.tamanio < 40 && <span className="badge badge-rechazado" style={{ marginLeft:8, fontSize:10 }}>No válida</span>}
                {p.observaciones && <div style={{ fontSize:12, color:'var(--text-muted)' }}>"{p.observaciones}"</div>}
                {p.fiscalizador_nombre && <div style={{ fontSize:11, color:'var(--text-muted)' }}>Fisc.: {p.fiscalizador_nombre} {p.fiscalizador_apellido}</div>}
              </div>
              <div style={{ fontSize:11, color:'var(--text-muted)', textAlign:'right' }}>
                {new Date(p.created_at).toLocaleTimeString('es-UY', { hour:'2-digit', minute:'2-digit' })}
              </div>
            </div>
          </div>
        ))
      )}
    </Layout>
  );
}

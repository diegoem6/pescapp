import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layout } from '../../components/Layout';
import api from '../../api';

// Fix default marker icons (Leaflet + bundlers issue)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const boatIcon = (hasPendingCall) => L.divIcon({
  className: '',
  html: `<div style="
    background:${hasPendingCall ? '#f85149' : '#1a7f37'};
    border:2px solid #fff;
    border-radius:50%;
    width:36px;height:36px;
    display:flex;align-items:center;justify-content:center;
    font-size:18px;
    box-shadow:0 2px 8px rgba(0,0,0,0.4);
    ${hasPendingCall ? 'animation:pulse-marker 1.2s infinite;' : ''}
  ">⛵</div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
  popupAnchor: [0, -20],
});

// Centrar mapa en los marcadores
function FitBounds({ positions }) {
  const map = useMap();
  useEffect(() => {
    if (positions.length === 0) return;
    if (positions.length === 1) {
      map.setView([positions[0].lat, positions[0].lon], 14);
    } else {
      const bounds = L.latLngBounds(positions.map(p => [p.lat, p.lon]));
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [positions.length]);
  return null;
}

export function FiscalMapa({ socket }) {
  const [concursos, setConcursos] = useState([]);
  const [concursoId, setConcursoId] = useState('');
  const [ubicaciones, setUbicaciones] = useState({});
  const [llamadasPendientes, setLlamadasPendientes] = useState([]);

  useEffect(() => {
    api.get('/concursos').then(({ data }) => {
      const activos = data.filter(c => c.activo);
      setConcursos(activos);
      if (activos.length) setConcursoId(activos[0].id);
    });
  }, []);

  useEffect(() => {
    if (!concursoId) return;

    // Cargar llamadas pendientes para saber quién llamó
    api.get(`/llamadas?concurso_id=${concursoId}`)
      .then(({ data }) => setLlamadasPendientes(data));

    if (!socket) return;

    socket.emit('join_concurso', concursoId);

    // Recibir ubicaciones actuales al unirse
    socket.on('ubicaciones_iniciales', (lista) => {
      const mapa = {};
      lista.forEach(u => { mapa[u.pescador_id] = u; });
      setUbicaciones(mapa);
    });

    socket.on('ubicacion_pescador', (u) => {
      setUbicaciones(prev => ({ ...prev, [u.pescador_id]: u }));
    });

    socket.on('nueva_llamada', (l) => {
      setLlamadasPendientes(prev => {
        if (prev.find(x => x.id === l.id)) return prev;
        return [...prev, l];
      });
    });

    socket.on('llamada_tomada', ({ llamada_id }) => {
      setLlamadasPendientes(prev => prev.filter(x => x.id !== llamada_id));
    });

    socket.on('llamada_cancelada', ({ llamada_id }) => {
      setLlamadasPendientes(prev => prev.filter(x => x.id !== llamada_id));
    });

    return () => {
      socket.off('ubicaciones_iniciales');
      socket.off('ubicacion_pescador');
      socket.off('nueva_llamada');
      socket.off('llamada_tomada');
      socket.off('llamada_cancelada');
    };
  }, [concursoId, socket]);

  const pescadoresConUbicacion = Object.values(ubicaciones);
  const pendientesIds = new Set(llamadasPendientes.map(l => l.pescador_id));

  const fmtTime = (iso) => {
    const diff = Math.round((Date.now() - new Date(iso)) / 1000);
    if (diff < 60) return `hace ${diff}s`;
    return `hace ${Math.round(diff / 60)}min`;
  };

  return (
    <Layout title="Mapa">
      <h1 className="page-title">Mapa de <span>Lanchas</span></h1>

      {concursos.length > 0 && (
        <select className="form-select" value={concursoId} onChange={e => setConcursoId(e.target.value)} style={{ marginBottom:12 }}>
          {concursos.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      )}

      <div style={{ fontSize:12, color:'var(--text-muted)', marginBottom:8, display:'flex', gap:16 }}>
        <span>🟢 En concurso</span>
        <span>🔴 Llamando</span>
        <span style={{ marginLeft:'auto' }}>{pescadoresConUbicacion.length} lancha{pescadoresConUbicacion.length !== 1 ? 's' : ''} visible{pescadoresConUbicacion.length !== 1 ? 's' : ''}</span>
      </div>

      <div style={{ borderRadius:12, overflow:'hidden', border:'1px solid var(--border)', height:420 }}>
        <MapContainer
          center={[-34.9, -56.2]}
          zoom={10}
          style={{ height:'100%', width:'100%' }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />

          <FitBounds positions={pescadoresConUbicacion} />

          {pescadoresConUbicacion.map(u => {
            const tieneLlamada = pendientesIds.has(u.pescador_id);
            const llamada = llamadasPendientes.find(l => l.pescador_id === u.pescador_id);
            return (
              <Marker
                key={u.pescador_id}
                position={[u.lat, u.lon]}
                icon={boatIcon(tieneLlamada)}
              >
                <Popup>
                  <div style={{ minWidth:160 }}>
                    <div style={{ fontWeight:700, fontSize:14 }}>⛵ {u.embarcacion || `${u.nombre} ${u.apellido}`}</div>
                    <div style={{ fontSize:12, color:'#666' }}>{u.nombre} {u.apellido}</div>
                    <div style={{ fontSize:11, color:'#999', marginTop:4 }}>
                      Actualizado {fmtTime(u.updated_at)}
                    </div>
                    {tieneLlamada && (
                      <div style={{ marginTop:6, padding:'4px 8px', background:'#f85149', color:'#fff', borderRadius:6, fontSize:12, fontWeight:700 }}>
                        🚨 Llamando — {llamada?.created_at ? fmtTime(llamada.created_at) : ''}
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* Círculo pulsante alrededor de los que llaman */}
          {llamadasPendientes.filter(l => ubicaciones[l.pescador_id]).map(l => {
            const u = ubicaciones[l.pescador_id];
            return (
              <Circle
                key={`ring-${l.id}`}
                center={[u.lat, u.lon]}
                radius={80}
                pathOptions={{ color:'#f85149', fillColor:'#f85149', fillOpacity:0.15, weight:2 }}
              />
            );
          })}
        </MapContainer>
      </div>

      {pescadoresConUbicacion.length === 0 && (
        <div style={{ textAlign:'center', color:'var(--text-muted)', fontSize:13, marginTop:12 }}>
          Ningún pescador ha compartido su ubicación aún
        </div>
      )}

      <style>{`
        @keyframes pulse-marker {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.25); opacity: 0.8; }
        }
      `}</style>
    </Layout>
  );
}

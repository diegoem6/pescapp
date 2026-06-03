import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Layout } from '../../components/Layout';
import api from '../../api';

export function AdminConcursoDetalle() {
  const { id } = useParams();
  const [concurso, setConcurso] = useState(null);
  const [tab, setTab] = useState('inscripciones');
  const [inscripciones, setInscripciones] = useState([]);
  const [fiscalizadores, setFiscalizadores] = useState([]);
  const [allFisc, setAllFisc] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get(`/concursos/${id}`),
      api.get(`/concursos/${id}/inscripciones`),
      api.get(`/concursos/${id}/fiscalizadores`),
      api.get('/users?rol=fiscalizador'),
    ]).then(([c, ins, fisc, af]) => {
      setConcurso(c.data);
      setInscripciones(ins.data);
      setFiscalizadores(fisc.data);
      setAllFisc(af.data);
      setLoading(false);
    });
  }, [id]);

  const updateInsc = async (iid, estado) => {
    await api.patch(`/concursos/${id}/inscripciones/${iid}`, { estado });
    setInscripciones(ins => ins.map(i => i.id === iid ? {...i, estado} : i));
  };

  const deleteInsc = async (iid) => {
    if (!confirm('¿Eliminar inscripción?')) return;
    await api.delete(`/concursos/${id}/inscripciones/${iid}`);
    setInscripciones(ins => ins.filter(i => i.id !== iid));
  };

  const addFisc = async (fid) => {
    await api.post(`/concursos/${id}/fiscalizadores`, { fiscalizador_id: fid });
    const f = allFisc.find(x => x.id === fid);
    if (f) setFiscalizadores(fs => [...fs, f]);
  };

  const removeFisc = async (fid) => {
    await api.delete(`/concursos/${id}/fiscalizadores/${fid}`);
    setFiscalizadores(fs => fs.filter(x => x.id !== fid));
  };

  const badgeClass = (e) => e === 'admitido' ? 'badge-admitido' : e === 'rechazado' ? 'badge-rechazado' : 'badge-pending';

  if (loading) return <Layout title="Cargando..."><div className="spinner" /></Layout>;

  const availFisc = allFisc.filter(f => !fiscalizadores.find(x => x.id === f.id));

  return (
    <Layout title={concurso?.nombre}>
      <h1 className="page-title" style={{ fontSize:20 }}>{concurso.nombre}</h1>
      <p className="page-sub">{concurso.descripcion}</p>

      {/* Tabs */}
      <div style={{ display:'flex', gap:0, marginBottom:16, background:'var(--bg3)', borderRadius:'var(--radius)', padding:3 }}>
        {['inscripciones','fiscalizadores'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            style={{ flex:1, padding:'8px 4px', border:'none', borderRadius:'var(--radius)', cursor:'pointer', fontFamily:'var(--font-display)', fontSize:13, fontWeight:700, letterSpacing:'0.06em', textTransform:'uppercase',
              background: tab===t ? 'var(--bg2)' : 'transparent',
              color: tab===t ? 'var(--amber)' : 'var(--text-dim)',
            }}>
            {t === 'inscripciones' ? `Inscriptos (${inscripciones.length})` : `Fiscaliz. (${fiscalizadores.length})`}
          </button>
        ))}
      </div>

      {tab === 'inscripciones' && (
        <>
          {inscripciones.length === 0 ? <div className="empty-state">Sin inscripciones</div> :
          inscripciones.map(i => (
            <div key={i.id} className="card" style={{ marginBottom:8 }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
                <div>
                  <div style={{ fontWeight:600 }}>{i.nombre} {i.apellido}</div>
                  <div style={{ fontSize:12, color:'var(--text-dim)' }}>⛵ {i.embarcacion} · {i.tripulantes} trip.</div>
                  <div style={{ fontSize:12, color:'var(--text-muted)' }}>{i.email} {i.celular && `· ${i.celular}`}</div>
                </div>
                <span className={`badge ${badgeClass(i.estado)}`}>{i.estado}</span>
              </div>
              <div className="action-row" style={{ flexWrap:'wrap' }}>
                {i.estado !== 'admitido' && (
                  <button className="btn btn-success btn-sm" onClick={() => updateInsc(i.id, 'admitido')}>Admitir</button>
                )}
                {i.estado !== 'rechazado' && (
                  <button className="btn btn-danger btn-sm" onClick={() => updateInsc(i.id, 'rechazado')}>Rechazar</button>
                )}
                <button className="btn btn-secondary btn-sm" onClick={() => deleteInsc(i.id)}>Eliminar</button>
              </div>
            </div>
          ))}
        </>
      )}

      {tab === 'fiscalizadores' && (
        <>
          {availFisc.length > 0 && (
            <div className="card" style={{ marginBottom:12 }}>
              <div className="card-title" style={{ fontSize:13, marginBottom:10 }}>Agregar Fiscalizador</div>
              <div style={{ display:'flex', gap:8 }}>
                <select className="form-select" id="fisc-select" style={{ flex:1 }}>
                  {availFisc.map(f => (
                    <option key={f.id} value={f.id}>{f.nombre} {f.apellido}</option>
                  ))}
                </select>
                <button className="btn btn-primary btn-sm" onClick={() => {
                  const sel = document.getElementById('fisc-select').value;
                  if (sel) addFisc(sel);
                }}>Agregar</button>
              </div>
            </div>
          )}

          {fiscalizadores.length === 0 ? <div className="empty-state">Sin fiscalizadores asignados</div> :
          fiscalizadores.map(f => (
            <div key={f.id} className="card" style={{ marginBottom:8, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <div style={{ fontWeight:600 }}>{f.nombre} {f.apellido}</div>
                <div style={{ fontSize:12, color:'var(--text-dim)' }}>{f.email}</div>
              </div>
              <button className="btn btn-danger btn-sm" onClick={() => removeFisc(f.id)}>Quitar</button>
            </div>
          ))}
        </>
      )}
    </Layout>
  );
}

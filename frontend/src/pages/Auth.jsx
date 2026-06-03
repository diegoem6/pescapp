import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';

export function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const user = await login(form.email, form.password);
      if (user.rol === 'admin') navigate('/admin');
      else if (user.rol === 'fiscalizador') navigate('/fiscal');
      else navigate('/pescador');
    } catch (err) {
      setError(err.response?.data?.error || 'Error al iniciar sesión');
    } finally { setLoading(false); }
  };

  return (
    <div className="login-page">
      <div className="login-logo">PescaApp</div>
      <div className="login-tagline">Concursos de Pesca · Uruguay</div>
      <div className="login-box">
        <form onSubmit={handleSubmit}>
          {error && (
            <div style={{ background:'rgba(224,82,82,0.1)', border:'1px solid var(--red)', borderRadius:'var(--radius)', padding:'10px 12px', marginBottom:16, color:'var(--red)', fontSize:14 }}>
              {error}
            </div>
          )}
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-input" type="email" autoComplete="email" required
              value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} />
          </div>
          <div className="form-group">
            <label className="form-label">Contraseña</label>
            <input className="form-input" type="password" autoComplete="current-password" required
              value={form.password} onChange={e => setForm(f => ({...f, password: e.target.value}))} />
          </div>
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading}>
            {loading ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>
        <hr className="divider" />
        <p style={{ textAlign:'center', color:'var(--text-dim)', fontSize:14 }}>
          ¿Primera vez?{' '}
          <Link to="/registro" style={{ color:'var(--amber)', textDecoration:'none', fontWeight:600 }}>
            Registrate como pescador
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const [form, setForm] = useState({ nombre:'', apellido:'', celular:'', email:'', password:'', embarcacion:'', tripulantes:1 });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const set = (k) => (e) => setForm(f => ({...f, [k]: e.target.value}));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await api.post('/auth/registro', form);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2500);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al registrarse');
    } finally { setLoading(false); }
  };

  if (success) return (
    <div className="login-page">
      <div className="login-logo">✓</div>
      <div className="login-tagline">¡Registro exitoso!</div>
      <p style={{ color:'var(--text-dim)', textAlign:'center' }}>Redirigiendo al login...</p>
    </div>
  );

  return (
    <div className="login-page" style={{ justifyContent:'flex-start', paddingTop:32 }}>
      <div className="login-logo" style={{ fontSize:32 }}>Registro Pescador</div>
      <div className="login-tagline">Completá tus datos para solicitar acceso</div>
      <div className="login-box">
        <form onSubmit={handleSubmit}>
          {error && (
            <div style={{ background:'rgba(224,82,82,0.1)', border:'1px solid var(--red)', borderRadius:'var(--radius)', padding:'10px 12px', marginBottom:16, color:'var(--red)', fontSize:14 }}>
              {error}
            </div>
          )}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 12px' }}>
            <div className="form-group">
              <label className="form-label">Nombre</label>
              <input className="form-input" required value={form.nombre} onChange={set('nombre')} />
            </div>
            <div className="form-group">
              <label className="form-label">Apellido</label>
              <input className="form-input" required value={form.apellido} onChange={set('apellido')} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-input" type="email" required value={form.email} onChange={set('email')} />
          </div>
          <div className="form-group">
            <label className="form-label">Celular</label>
            <input className="form-input" type="tel" value={form.celular} onChange={set('celular')} />
          </div>
          <div className="form-group">
            <label className="form-label">Contraseña</label>
            <input className="form-input" type="password" required minLength={6} value={form.password} onChange={set('password')} />
          </div>
          <div className="form-group">
            <label className="form-label">Nombre de Embarcación</label>
            <input className="form-input" required value={form.embarcacion} onChange={set('embarcacion')} />
          </div>
          <div className="form-group">
            <label className="form-label">Tripulantes</label>
            <input className="form-input" type="number" min={1} max={20} value={form.tripulantes} onChange={set('tripulantes')} />
          </div>
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading}>
            {loading ? 'Registrando...' : 'Solicitar Registro'}
          </button>
        </form>
        <hr className="divider" />
        <p style={{ textAlign:'center', color:'var(--text-dim)', fontSize:14 }}>
          <Link to="/login" style={{ color:'var(--amber)', textDecoration:'none' }}>← Volver al login</Link>
        </p>
      </div>
    </div>
  );
}

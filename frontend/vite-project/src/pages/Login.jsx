import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { errMsg } from '../api';

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (mode === 'login') await login(f.email, f.password);
      else await register(f.name, f.email, f.password);
    } catch (x) {
      setErr(errMsg(x));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-art">
        <h1>
          Smart logistics for <span>North East India</span>
        </h1>
        <p>Live GIS tracking · safest-route intelligence · landslide &amp; flood alerts · offline field reporting.</p>
        <ul>
          <li>🧭 Recommends the safest feasible route, not just the shortest</li>
          <li>⛰️ Real-time incidents from control room and drivers</li>
          <li>🌐 Alerts in English, हिन्दी, অসমীয়া, বাংলা</li>
        </ul>
      </div>
      <form className="login-card" onSubmit={submit}>
        <h2>{mode === 'login' ? 'Sign in' : 'Create driver account'}</h2>
        {mode === 'register' && <input placeholder="Full name" value={f.name} onChange={set('name')} required />}
        <input type="email" placeholder="Email" value={f.email} onChange={set('email')} required />
        <input type="password" placeholder="Password (min 6)" value={f.password} onChange={set('password')} required minLength={6} />
        {err && <div className="alert err">{err}</div>}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Register'}
        </button>
        <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New driver? Create an account' : 'Have an account? Sign in'}
        </button>
        {mode === 'login' && (
          <div className="demo">
            Demo (after <code>npm run seed</code>): <b>admin@ner.gov</b> / Admin@123
          </div>
        )}
      </form>
    </div>
  );
}
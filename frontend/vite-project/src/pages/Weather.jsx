import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api';
import { PageHead } from '../components/UI.jsx';
import { timeAgo } from '../constants';

const LEVEL_COLOR = { light: '#2f9e44', moderate: '#4dabf7', heavy: '#e8a317', 'very-heavy': '#e8590c', extreme: '#c92a2a' };

export default function Weather() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api.get('/weather/overview').then((r) => setD(r.data)).catch(() => setErr('Could not load weather.'));
  }, []);

  if (err) return <div className="alert err">{err}</div>;
  if (!d) return <div className="splash">Fetching weather…</div>;
  const ok = d.stations.filter((s) => s.available);

  return (
    <>
      <PageHead title="Weather intelligence" sub={`Forecast from Open-Meteo · updated ${timeAgo(d.updatedAt)} · rainfall classes follow IMD (mm / 24 h).`} />
      {!d.available && <div className="alert warn">Weather service unreachable from the server. Route risk is computed without weather until it returns.</div>}

      {d.alerts.length > 0 && (
        <div className="card">
          <h3>⚠️ Active weather warnings</h3>
          {d.alerts.map((a, i) => (
            <div key={i} className={`alert-row sev-${a.severity}`}>
              <b>{a.place}</b>
              <span>{a.message}</span>
            </div>
          ))}
        </div>
      )}

      <div className="wx-grid">
        {d.stations.map((s) => (
          <div key={s.name} className="wx-card">
            <div className="wx-top">
              <b>{s.name}</b>
              <small>{s.state}</small>
            </div>
            {s.available ? (
              <>
                <div className="wx-temp">{Math.round(s.temperature)}°C</div>
                <span className="badge" style={{ background: `${LEVEL_COLOR[s.level.key]}22`, color: LEVEL_COLOR[s.level.key] }}>
                  {s.level.label} rain
                </span>
                <div className="wx-row">
                  <span>🌧️ Now {s.precipitationNow} mm</span>
                  <span>💨 {Math.round(s.windSpeed)} km/h</span>
                  <span>💧 {s.humidity}%</span>
                </div>
                <div className="wx-row">
                  <span>24 h: <b>{s.rain24h} mm</b></span>
                  <span>72 h: <b>{s.rain72h} mm</b></span>
                </div>
                <div className="wx-days">
                  {s.daily.map((x) => (
                    <div key={x.date}>
                      <small>{new Date(x.date).toLocaleDateString('en-IN', { weekday: 'short' })}</small>
                      <b>{x.rain} mm</b>
                      <small>
                        {Math.round(x.tmin)}–{Math.round(x.tmax)}°
                      </small>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="muted">No data.</p>
            )}
          </div>
        ))}
      </div>

      {ok.length > 0 && (
        <div className="card">
          <h3>Forecast rainfall by station</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={ok.map((s) => ({ name: s.name.replace(' (Gateway)', ''), '24 h': s.rain24h, '72 h': s.rain72h }))}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" interval={0} angle={-30} textAnchor="end" height={70} />
              <YAxis unit=" mm" />
              <Tooltip />
              <Legend />
              <Bar dataKey="24 h" fill="#1971c2" />
              <Bar dataKey="72 h" fill="#74c0fc" />
            </BarChart>
          </ResponsiveContainer>
          <p className="muted">Weather feeds the route-risk score: heavier forecast rain along a route raises its risk and lengthens its adjusted ETA.</p>
        </div>
      )}
    </>
  );
}
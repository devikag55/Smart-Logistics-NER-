import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api.js';
import { PageHead, Progress, RiskBadge } from '../components/UI.jsx';
import { RISK_COLOR, timeAgo } from '../constants.js';

export default function Predictions() {
  const [d, setD] = useState(null);
  useEffect(() => {
    api.get('/predictions').then((r) => setD(r.data));
  }, []);
  if (!d) return <div className="splash">Computing risk index…</div>;
  const top = d.predictions.slice(0, 10);

  return (
    <>
      <PageHead title="AI disruption risk prediction" sub={`Likelihood of transport disruption in the next 72 h · generated ${timeAgo(d.generatedAt)}`} />
      {!d.weatherAvailable && <div className="alert warn">Forecast rainfall unavailable — scores reflect terrain and recent incidents only.</div>}
      <div className="card">
        <h3>Highest-risk districts</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={top} layout="vertical" margin={{ left: 40 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" domain={[0, 100]} unit="%" />
            <YAxis type="category" dataKey="name" width={140} />
            <Tooltip formatter={(v) => `${v}%`} />
            <Bar dataKey="probability">
              {top.map((p) => (
                <Cell key={p.name} fill={RISK_COLOR[p.level]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className="muted">
          Explainable weighted model: forecast 72 h rainfall × terrain susceptibility (landslide / flood-proneness) + recent incident pressure (last 30 days) + baseline terrain exposure. It is a decision-support
          index, not a trained machine-learning model — replace the static terrain values with GSI / NDMA data and train on historical incidents to improve it.
        </p>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>District</th>
                <th>State</th>
                <th>Risk</th>
                <th style={{ minWidth: 160 }}>Probability</th>
                <th>Likely</th>
                <th>Rain 72 h</th>
                <th>Incidents (30 d)</th>
                <th>Advisory</th>
              </tr>
            </thead>
            <tbody>
              {d.predictions.map((p) => (
                <tr key={p.name}>
                  <td>
                    <b>{p.name}</b>
                  </td>
                  <td>{p.state}</td>
                  <td>
                    <RiskBadge level={p.level} />
                  </td>
                  <td>
                    <Progress value={p.probability} color={RISK_COLOR[p.level]} />
                    <small>{p.probability}%</small>
                  </td>
                  <td>{p.likelyDisruption}</td>
                  <td>{p.factors.rain72h === null ? '—' : `${p.factors.rain72h} mm`}</td>
                  <td>{p.factors.recentIncidents}</td>
                  <td>{p.advisory}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
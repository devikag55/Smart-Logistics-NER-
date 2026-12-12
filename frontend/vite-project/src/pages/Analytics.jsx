import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api';
import { PageHead, Progress, StatCard } from '../components/UI.jsx';
import { RISK_COLOR, SEV_COLOR } from '../constants';

const PALETTE = ['#1971c2', '#2f9e44', '#e8a317', '#e8590c', '#7048e8', '#0c8599'];

export default function Analytics() {
  const [d, setD] = useState(null);
  useEffect(() => {
    api.get('/analytics').then((r) => setD(r.data));
  }, []);
  if (!d) return <div className="splash">Crunching numbers…</div>;
  const t = d.totals;

  const csv = () => {
    const rows = [['Month', 'Deliveries', 'Delivered', 'Delayed', 'Incidents'], ...d.monthly.map((m) => [m.label, m.deliveries, m.delivered, m.delayed, m.incidents])];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'monthly-logistics-report.csv';
    a.click();
  };

  return (
    <>
      <PageHead title="Analytics & reports" sub="Performance over the last 6 months.">
        <button className="btn ghost" onClick={csv}>
          ⬇ Monthly report (CSV)
        </button>
        <button className="btn ghost" onClick={() => window.print()}>
          🖨 Print
        </button>
      </PageHead>

      <div className="stats">
        <StatCard label="Total deliveries" value={t.deliveries} icon="📦" />
        <StatCard label="Successful" value={t.successful} tone="good" hint={`${t.successRate}% success rate`} />
        <StatCard label="Delayed" value={t.delayed} tone={t.delayed ? 'warn' : 'good'} hint={`${t.onTimeRate}% of completed on time`} />
        <StatCard label="In progress" value={t.inProgress} tone="info" />
        <div className="stat">
          <div className="stat-top">
            <span className="stat-label">Vehicle utilization</span>
          </div>
          <div className="stat-value">{d.utilization.percent}%</div>
          <Progress value={d.utilization.percent} />
          <div className="stat-hint">
            {d.utilization.busy} of {d.utilization.operational} operational vehicles busy
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Monthly deliveries</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={d.monthly}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="delivered" name="Delivered" fill="#2f9e44" />
              <Bar dataKey="delayed" name="Delayed" fill="#e8590c" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>Incidents per month</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={d.monthly}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Line type="monotone" dataKey="incidents" name="Incidents" stroke="#c92a2a" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>Incidents by type</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={d.incidentsByType} dataKey="value" nameKey="name" outerRadius={95} label={(e) => e.value}>
                {d.incidentsByType.map((_, i) => (
                  <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>Incidents by severity</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={d.incidentsBySeverity}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" name="Incidents">
                {d.incidentsBySeverity.map((s) => (
                  <Cell key={s.name} fill={SEV_COLOR[s.name]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>Route safety (risk level of deliveries)</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={d.routeSafety} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} label={(e) => e.value}>
                {d.routeSafety.map((s) => (
                  <Cell key={s.name} fill={RISK_COLOR[s.name]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>Deliveries per vehicle (top 8)</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={d.perVehicle} layout="vertical" margin={{ left: 30 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={110} />
              <Tooltip />
              <Bar dataKey="value" name="Deliveries" fill="#1971c2" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h3>Monthly logistics report</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th>Deliveries</th>
                <th>Delivered</th>
                <th>Delayed</th>
                <th>Success rate</th>
                <th>Incidents</th>
              </tr>
            </thead>
            <tbody>
              {d.monthly.map((m) => (
                <tr key={m.key}>
                  <td>{m.label}</td>
                  <td>{m.deliveries}</td>
                  <td>{m.delivered}</td>
                  <td>{m.delayed}</td>
                  <td>{m.deliveries ? Math.round((m.delivered / m.deliveries) * 100) : 0}%</td>
                  <td>{m.incidents}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
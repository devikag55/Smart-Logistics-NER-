import { useEffect, useState } from 'react';
import { RISK_COLOR, SEV_COLOR, STATUS_CLASS } from '../constants';

export function StatCard({ label, value, hint, tone = 'neutral', icon }) {
  return (
    <div className={`stat tone-${tone}`}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {icon && <span className="stat-icon">{icon}</span>}
      </div>
      <div className="stat-value">{value}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </div>
  );
}

export const StatusBadge = ({ status }) => <span className={`badge st-${STATUS_CLASS[status] || 'avail'}`}>{status}</span>;

export const SeverityBadge = ({ severity }) => (
  <span className="badge" style={{ background: `${SEV_COLOR[severity]}22`, color: SEV_COLOR[severity] }}>
    {severity}
  </span>
);

export const RiskBadge = ({ level, score }) => (
  <span className="badge" style={{ background: `${RISK_COLOR[level]}22`, color: RISK_COLOR[level] }}>
    {level}
    {score !== undefined ? ` · ${score}` : ''}
  </span>
);

export function Progress({ value, color }) {
  return (
    <div className="progress">
      <div style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} />
    </div>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export const Field = ({ label, children, hint }) => (
  <label className="field">
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);

export const Empty = ({ children }) => <div className="empty">{children}</div>;

export function PageHead({ title, sub, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="page-actions">{children}</div>
    </div>
  );
}

export function Toaster() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const h = (e) => {
      const id = Math.random();
      setItems((x) => [...x, { id, ...e.detail }]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
    };
    window.addEventListener('app-toast', h);
    return () => window.removeEventListener('app-toast', h);
  }, []);
  return (
    <div className="toaster">
      {items.map((i) => (
        <div key={i.id} className={`toast ${i.type}`}>
          {i.message}
        </div>
      ))}
    </div>
  );
}
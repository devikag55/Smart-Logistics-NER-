// One shared Server-Sent-Events connection for the whole app (browsers limit connections per host).
import { useEffect, useRef } from 'react';
import { API_BASE } from './api';

const EVENTS = ['positions', 'stats', 'refresh', 'notification'];
const subs = new Set();
let es = null;

function connect() {
  const token = localStorage.getItem('token');
  if (!token || es) return;
  es = new EventSource(`${API_BASE}/stream?token=${encodeURIComponent(token)}`);
  EVENTS.forEach((ev) =>
    es.addEventListener(ev, (e) => {
      let data;
      try {
        data = JSON.parse(e.data);
      } catch {
        return;
      }
      subs.forEach((s) => s.current[ev]?.(data));
    })
  );
}

export function closeStream() {
  if (es) es.close();
  es = null;
}

/** handlers: { positions, stats, refresh, notification } - any subset */
export function useStream(handlers) {
  const ref = useRef(handlers);
  ref.current = handlers;
  useEffect(() => {
    subs.add(ref);
    connect();
    return () => {
      subs.delete(ref);
      if (subs.size === 0) closeStream();
    };
  }, []);
}
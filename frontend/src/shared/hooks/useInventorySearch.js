import { useEffect, useState } from 'react';
import client, { getApiErrorMessage } from '../api/client';

export default function useInventorySearch(mode) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    client
      .get('/api/inventory', { params: { mode } })
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.content;
        if (!Array.isArray(list)) throw new Error('Inventory service returned an invalid response.');
        if (active) setItems(list);
      })
      .catch((requestError) => {
        if (active) {
          setItems([]);
          setError(getApiErrorMessage(requestError));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode]);

  return { items, loading, error };
}

export function formatInventoryTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export function formatInventoryDuration(departure, arrival) {
  if (!departure || !arrival) return '—';
  const durationMinutes = Math.round((new Date(arrival).getTime() - new Date(departure).getTime()) / 60000);
  if (!Number.isFinite(durationMinutes) || durationMinutes < 0) return '—';
  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;
  return `${hours}h ${minutes}m`;
}

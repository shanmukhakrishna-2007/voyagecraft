import { useEffect, useState } from 'react';
import client, { getApiErrorMessage } from '../api/client';

export default function SavedTravelerChips({ onSelect }) {
  const [travelers, setTravelers] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    client.get('/api/auth/travelers')
      .then(({ data }) => {
        if (!active) return;
        if (!Array.isArray(data)) throw new Error('Saved travelers service returned an invalid response.');
        setTravelers(data);
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError));
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) return <p role="status" className="text-xs text-slate-500">Saved travelers unavailable: {error}</p>;
  if (!travelers.length) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-600">Saved co-travelers</p>
      <div className="flex flex-wrap gap-2">
        {travelers.map((traveler) => (
          <button
            key={traveler.id || traveler.travelerId}
            type="button"
            onClick={() => onSelect(traveler)}
            className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
          >
            {traveler.fullName || traveler.name || traveler.email}
          </button>
        ))}
      </div>
    </div>
  );
}

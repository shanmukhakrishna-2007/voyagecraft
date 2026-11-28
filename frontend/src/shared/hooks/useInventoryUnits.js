import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { GATEWAY_URL } from '../api/client';

export default function useInventoryUnits(inventoryId) {
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(Boolean(inventoryId));
  const [error, setError] = useState('');
  const requestRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!inventoryId) {
      setUnits([]);
      setLoading(false);
      setError('This selection has no backend inventory identifier. Live units cannot be loaded.');
      return;
    }

    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError('');

    try {
      const { data } = await apiClient.get(`/api/inventory/${inventoryId}/units`, {
        signal: controller.signal,
      });
      if (!Array.isArray(data)) {
        throw new Error('Inventory service returned an invalid units response.');
      }
      setUnits(data);
    } catch (requestError) {
      if (requestError.name !== 'CanceledError' && requestError.name !== 'AbortError') {
        setUnits([]);
        setError(getApiErrorMessage(requestError));
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [inventoryId]);

  useEffect(() => {
    if (!inventoryId) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) refresh();
    });

    const source = new EventSource(`${GATEWAY_URL}/api/inventory/stream`);
    const onCapacityUpdate = (event) => {
      try {
        const update = JSON.parse(event.data);
        if (update.inventoryId === inventoryId) refresh();
      } catch {
        refresh();
      }
    };
    source.addEventListener('capacity-update', onCapacityUpdate);

    return () => {
      active = false;
      source.close();
      requestRef.current?.abort();
    };
  }, [inventoryId, refresh]);

  return {
    units,
    loading,
    error: inventoryId ? error : 'This selection has no backend inventory identifier. Live units cannot be loaded.',
    refresh,
  };
}

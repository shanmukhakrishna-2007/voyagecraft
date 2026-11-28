import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { GATEWAY_URL } from '../api/client';

export function useInventoryStream() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const source = new EventSource(`${GATEWAY_URL}/api/inventory/stream`);

    source.addEventListener('capacity-update', () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['packages'] });
    });

    return () => source.close();
  }, [queryClient]);
}
'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import type { HazardDTO } from './hazards';

/** Loads active hazard reports, refreshes every 15s and handles community voting. */
export function useHazards() {
  const router = useRouter();
  const { status } = useSession();
  const [hazards, setHazards] = useState<HazardDTO[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/reports', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setHazards(data.reports as HazardDTO[]);
    } catch {
      /* offline: keep what we have */
    }
  }, []);

  useEffect(() => {
    if (status === 'loading') return;
    void load();
    const id = window.setInterval(load, 15000);
    return () => window.clearInterval(id);
  }, [load, status]);

  const vote = useCallback(
    async (id: string, action: 'confirm' | 'resolve') => {
      const res = await fetch(`/api/reports/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.status === 401) router.push('/login');
      await load();
    },
    [load, router],
  );

  return { hazards, reload: load, vote, signedIn: status === 'authenticated' };
}

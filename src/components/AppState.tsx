'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { LatLng } from '@/lib/geo';

type AppCtx = {
  toast: (msg: string) => void;
  sosLoc: LatLng | null;
  setSosLoc: (p: LatLng | null) => void;
  sosActive: boolean;
  setSosActive: (v: boolean) => void;
  lastKnown: LatLng | null;
  setLastKnown: (p: LatLng | null) => void;
  sosRequest: number;
  requestSos: () => void;
  navActive: boolean;
  setNavActive: (v: boolean) => void;
};

const Ctx = createContext<AppCtx | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const [sosLoc, setSosLoc] = useState<LatLng | null>(null);
  const [sosActive, setSosActive] = useState(false);
  const [lastKnown, setLastKnown] = useState<LatLng | null>(null);
  const [sosRequest, setSosRequest] = useState(0);
  const [navActive, setNavActive] = useState(false);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToastMsg(null), 4500);
  }, []);
  const requestSos = useCallback(() => setSosRequest((n) => n + 1), []);

  const value = useMemo(
    () => ({ toast, sosLoc, setSosLoc, sosActive, setSosActive, lastKnown, setLastKnown, sosRequest, requestSos, navActive, setNavActive }),
    [toast, sosLoc, sosActive, lastKnown, sosRequest, requestSos, navActive],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {toastMsg && (
        <div
          role="status"
          className="pointer-events-none fixed left-1/2 top-20 z-[70] max-w-[90%] -translate-x-1/2 animate-fadein rounded-xl bg-ink-800 px-4 py-2.5 text-center text-sm font-medium text-white shadow-xl"
        >
          {toastMsg}
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppStateProvider');
  return v;
}

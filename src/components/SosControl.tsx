'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DHAKA_CENTER, type LatLng } from '@/lib/geo';
import { getPosition } from '@/lib/geolocation';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { sosMessage, smsLink, whatsappLink } from '@/lib/sosMessage';
import { mapsLink } from '@/lib/time';
import { useApp } from './AppState';

type Dispatch = { id: string; contactName: string; channel: string; target: string; status: string };
type Incident = { id: string; lat: number; lng: number; startedAt: string; dispatches: Dispatch[] };

type Phase = 'idle' | 'countdown' | 'locating' | 'active' | 'verify' | 'closing';

export function SosControl() {
  const { t, num } = useI18n();
  const { data: session, status } = useSession();
  const signedIn = status === 'authenticated';
  const app = useApp();
  const pathname = usePathname();
  const { lastKnown, toast: onNotify, setSosLoc: onSosLocation } = app;
  const hideButton = pathname.startsWith('/admin') || pathname.startsWith('/login') || app.navActive;
  const [phase, setPhase] = useState<Phase>('idle');
  const [count, setCount] = useState(3);
  const [incident, setIncident] = useState<Incident | null>(null);
  const [noGps, setNoGps] = useState(false);
  const [needSignIn, setNeedSignIn] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const lastKnownRef = useRef(lastKnown);
  lastKnownRef.current = lastKnown;

  // Restore an active incident after a page reload.
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    fetch('/api/sos')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !d?.incident) return;
        setIncident(d.incident);
        setPhase('active');
        onSosLocation({ lat: d.incident.lat, lng: d.incident.lng });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [signedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    app.setSosActive(phase === 'active' || phase === 'verify' || phase === 'closing');
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Countdown
  useEffect(() => {
    if (phase !== 'countdown') return;
    setCount(3);
    const id = window.setInterval(() => {
      setCount((c) => {
        if (c <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const trigger = useCallback(async () => {
    setPhase('locating');
    let fix: { lat: number; lng: number; accuracy?: number };
    try {
      fix = await getPosition(8000);
      setNoGps(false);
    } catch {
      fix = { ...(lastKnownRef.current ?? DHAKA_CENTER) };
      setNoGps(true);
    }
    try {
      const res = await fetch('/api/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setIncident(data.incident);
      onSosLocation({ lat: data.incident.lat, lng: data.incident.lng });
      setPhase('active');
    } catch {
      setPhase('idle');
      onNotify(t('common.error'));
    }
  }, [onSosLocation, onNotify, t]);

  useEffect(() => {
    if (phase === 'countdown' && count === 0) void trigger();
  }, [phase, count, trigger]);

  // While active: refresh dispatch status and push live location.
  useEffect(() => {
    if (!incident || (phase !== 'active' && phase !== 'verify')) return;
    const poll = window.setInterval(async () => {
      try {
        const r = await fetch('/api/sos');
        if (r.ok) {
          const d = await r.json();
          if (d.incident) setIncident(d.incident);
        }
      } catch {
        /* keep last status */
      }
    }, 5000);
    const track = window.setInterval(async () => {
      try {
        const p = await getPosition(8000);
        onSosLocation({ lat: p.lat, lng: p.lng });
        await fetch('/api/sos', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: incident.id, action: 'location', lat: p.lat, lng: p.lng }),
        });
      } catch {
        /* GPS unavailable this tick */
      }
    }, 15000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(track);
    };
  }, [incident?.id, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Elapsed timer
  useEffect(() => {
    if (!incident || phase === 'idle') return;
    const tick = () => setElapsed(Math.floor((Date.now() - new Date(incident.startedAt).getTime()) / 1000));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [incident, phase]);

  const resolve = useCallback(
    async (snapshot: string | null) => {
      if (!incident) return;
      setPhase('closing');
      try {
        const res = await fetch('/api/sos', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: incident.id, action: 'resolve', snapshot }),
        });
        if (!res.ok) throw new Error(String(res.status));
        setIncident(null);
        onSosLocation(null);
        setPhase('idle');
        onNotify(t('sos.closed'));
      } catch {
        setPhase('active');
        onNotify(t('common.error'));
      }
    },
    [incident, onSosLocation, onNotify, t],
  );

  const onPress = () => {
    if (phase !== 'idle') return;
    if (!signedIn) {
      setNeedSignIn(true);
      return;
    }
    setCount(3);
    setPhase('countdown');
  };

  // "Start SOS" from the landing page
  const lastRequest = useRef(app.sosRequest);
  useEffect(() => {
    if (app.sosRequest === lastRequest.current) return;
    lastRequest.current = app.sosRequest;
    if (status !== 'loading') onPress();
  }, [app.sosRequest]); // eslint-disable-line react-hooks/exhaustive-deps

  const userName = session?.user?.name || session?.user?.email || 'PothProhori';
  const shareText = incident ? sosMessage(userName, incident.lat, incident.lng) : '';
  const shareContacts = incident
    ? incident.dispatches.filter((d) => d.channel === 'SMS')
    : [];

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  return (
    <>
      {/* Trigger button */}
      {phase === 'idle' && !hideButton && (
        <button
          onClick={onPress}
          aria-label={t('sos.hold')}
          className="fixed bottom-5 left-4 z-30 flex h-[76px] w-[76px] items-center justify-center rounded-full bg-red-600 text-xl font-extrabold tracking-wide text-white shadow-[0_6px_24px_rgba(220,38,38,0.55)] ring-4 ring-white/80 transition active:scale-95 hover:bg-red-700 dark:ring-ink-900/80"
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-red-500/40" aria-hidden="true" />
          <span className="relative">{t('sos.button')}</span>
        </button>
      )}

      {/* Sign-in prompt */}
      {needSignIn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button className="absolute inset-0 bg-black/60" aria-label={t('common.close')} onClick={() => setNeedSignIn(false)} />
          <div className="card relative z-10 w-full max-w-sm p-5 text-center">
            <p className="mb-4 text-sm">{t('sos.needSignIn')}</p>
            <a href="tel:999" className="btn-danger mb-2 w-full text-base">
              📞 {t('sos.call999')}
            </a>
            <Link href="/login" className="btn-primary w-full">
              {t('nav.signIn')}
            </Link>
            <button onClick={() => setNeedSignIn(false)} className="btn-ghost mt-2 w-full">
              {t('common.close')}
            </button>
          </div>
        </div>
      )}

      {/* Countdown / locating */}
      {(phase === 'countdown' || phase === 'locating') && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-red-700/95 p-6 text-center text-white" role="alertdialog" aria-live="assertive">
          {phase === 'countdown' ? (
            <>
              <p className="text-lg font-semibold">{t('sos.countdownTitle')}</p>
              <div className="my-4 flex h-40 w-40 items-center justify-center rounded-full border-8 border-white/80 text-8xl font-extrabold">
                {num(count)}
              </div>
              <p className="mb-6 max-w-xs text-sm text-red-100">{t('sos.countdownHint')}</p>
              <button onClick={() => setPhase('idle')} className="rounded-2xl bg-white px-10 py-3 text-lg font-bold text-red-700 hover:bg-red-50">
                {t('sos.cancel')}
              </button>
            </>
          ) : (
            <p className="text-xl font-semibold">{t('sos.locating')}</p>
          )}
        </div>
      )}

      {/* Active emergency mode */}
      {(phase === 'active' || phase === 'verify' || phase === 'closing') && incident && (
        <div className="fixed inset-0 z-50 animate-sosflash overflow-y-auto p-4 text-white" role="alertdialog" aria-live="assertive">
          <div className="mx-auto flex min-h-full max-w-md flex-col gap-3 py-2">
            <div className="text-center">
              <div className="text-3xl font-extrabold tracking-wide">{t('sos.activeTitle')}</div>
              <p className="text-sm text-red-100">{t('sos.activeSub')}</p>
              <p className="mt-1 font-mono text-2xl">
                {t('sos.since')} {num(mm)}:{num(ss)}
              </p>
            </div>

            <a href="tel:999" className="flex items-center justify-center gap-3 rounded-2xl bg-white px-4 py-4 text-2xl font-extrabold text-red-700 shadow-lg hover:bg-red-50">
              📞 {t('sos.call999')}
            </a>
            <p className="-mt-1 text-center text-xs text-red-100">{t('sos.h999')}</p>

            <div className="rounded-2xl bg-black/30 p-3 text-sm">
              <div className="font-semibold">{t('sos.location')}</div>
              <a
                href={mapsLink(incident.lat, incident.lng)}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-red-100 underline"
              >
                {incident.lat.toFixed(5)}, {incident.lng.toFixed(5)}
              </a>
              {noGps && <p className="mt-1 text-xs text-yellow-200">{t('sos.noGps')}</p>}
            </div>

            <div className="rounded-2xl bg-black/30 p-3 text-sm">
              <div className="mb-1 font-semibold">{t('sos.dispatch')}</div>
              {incident.dispatches.length === 0 ? (
                <div>
                  <p className="text-red-100">{t('sos.noContacts')}</p>
                  <Link href="/profile" className="mt-1 inline-block underline">
                    {t('sos.addContacts')}
                  </Link>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {incident.dispatches.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{d.contactName}</span>
                        <span className="block truncate text-xs text-red-100">
                          {t(`sos.channel.${d.channel}`)} · {d.target}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          d.status === 'SENT'
                            ? 'bg-green-500 text-white'
                            : d.status === 'FAILED'
                              ? 'bg-yellow-400 text-red-900'
                              : 'bg-white/25 text-white'
                        }`}
                      >
                        {t(`sos.status.${d.status}`)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {incident.dispatches.length > 0 && (
              <div className="rounded-2xl bg-black/30 p-3 text-sm">
                <div className="mb-2 font-semibold">{t('sos.shareHint')}</div>
                <ul className="space-y-2">
                  {shareContacts.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-medium">{d.contactName}</span>
                      <span className="flex shrink-0 gap-2">
                        <a
                          href={whatsappLink(d.target, shareText)}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-xl bg-green-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-600"
                        >
                          {t('sos.whatsapp')}
                        </a>
                        <a
                          href={smsLink(d.target, shareText)}
                          className="rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50"
                        >
                          {t('sos.sms')}
                        </a>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-auto pt-2">
              <button
                onClick={() => setPhase('verify')}
                disabled={phase === 'closing'}
                className="w-full rounded-2xl bg-green-500 px-4 py-4 text-lg font-extrabold text-white shadow-lg hover:bg-green-600 disabled:opacity-60"
              >
                ✓ {t('sos.iAmSafe')}
              </button>
            </div>
          </div>
        </div>
      )}

      {(phase === 'verify' || phase === 'closing') && (
        <CameraVerify closing={phase === 'closing'} onDone={resolve} onCancel={() => setPhase('active')} />
      )}
    </>
  );
}

function CameraVerify({
  closing,
  onDone,
  onCancel,
}: {
  closing: boolean;
  onDone: (snapshot: string | null) => void;
  onCancel: () => void;
}) {
  const { t, num } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const doneRef = useRef(false);
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);
  const [left, setLeft] = useState(3);

  const stop = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  };

  const capture = useCallback(() => {
    const v = videoRef.current;
    if (!v || doneRef.current || !v.videoWidth) return;
    doneRef.current = true;
    const w = Math.min(480, v.videoWidth);
    const h = Math.round((v.videoHeight / v.videoWidth) * w);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      doneRef.current = false;
      return;
    }
    ctx.drawImage(v, 0, 0, w, h);
    const data = canvas.toDataURL('image/jpeg', 0.6);
    stop();
    onDone(data);
  }, [onDone]);

  // Open the front camera automatically.
  const start = useCallback(async () => {
    setError(false);
    setReady(false);
    doneRef.current = false;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        await v.play().catch(() => {});
      }
      setReady(true);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    void start();
    return stop;
  }, [start]);

  // Auto-capture after a short countdown once the camera is live.
  useEffect(() => {
    if (!ready || closing) return;
    setLeft(3);
    const id = window.setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return l - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [ready, closing]);

  useEffect(() => {
    if (ready && left === 0 && !closing) capture();
  }, [ready, left, closing, capture]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true">
      <div className="card w-full max-w-sm p-4">
        <h2 className="text-lg font-bold">{t('sos.verifyTitle')}</h2>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">{t('sos.verifySub')}</p>

        {!error ? (
          <div className="relative overflow-hidden rounded-2xl bg-black">
            <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full -scale-x-100 object-cover" />
            {ready && !closing && left > 0 && (
              <div className="absolute inset-x-0 bottom-0 bg-black/55 py-2 text-center text-sm font-semibold text-white">
                {t('sos.verifyCapturing')} {num(left)}
              </div>
            )}
            {closing && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-sm font-semibold text-white">
                {t('sos.verifying')}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            {t('sos.cameraDenied')}
          </div>
        )}

        <div className="mt-3 grid gap-2">
          {!error && (
            <button disabled={!ready || closing} onClick={capture} className="btn-primary">
              📷 {t('sos.verifyCapture')}
            </button>
          )}
          {error && (
            <>
              <button disabled={closing} onClick={() => void start()} className="btn-primary">
                {t('common.retry')}
              </button>
              <button
                disabled={closing}
                onClick={() => {
                  stop();
                  onDone(null);
                }}
                className="btn-ghost"
              >
                {t('sos.resolveNoCamera')}
              </button>
            </>
          )}
          <button
            disabled={closing}
            onClick={() => {
              stop();
              onCancel();
            }}
            className="btn-ghost"
          >
            {t('common.back')}
          </button>
        </div>
      </div>
    </div>
  );
}

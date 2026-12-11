'use client';

import { Suspense, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { LogoIcon } from '@/components/Logo';

function LoginForm() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = params.get('callbackUrl') || '/';
  const isAdminFlow = callbackUrl.startsWith('/admin');

  const [tab, setTab] = useState<'signin' | 'register'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const credentialsSignIn = async () => {
    const res = await signIn('credentials', { email, password, redirect: false });
    if (res?.error) {
      setError(t('auth.invalid'));
      return;
    }
    router.push(callbackUrl);
    router.refresh();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (tab === 'register') {
        const res = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password }),
        });
        if (res.status === 409) {
          setError(t('auth.exists'));
          return;
        }
        if (!res.ok) {
          setError(t('auth.weak'));
          return;
        }
        // New accounts go straight to emergency-contact onboarding.
        const login = await signIn('credentials', { email, password, redirect: false });
        if (login?.error) {
          setError(t('auth.invalid'));
          return;
        }
        router.push('/profile');
        router.refresh();
        return;
      }
      await credentialsSignIn();
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-4 py-8">
      <div className="card p-6 shadow-lg">
        <div className="mb-5 flex flex-col items-center text-center">
          <LogoIcon size={56} />
          <h1 className="mt-3 text-xl font-bold">{isAdminFlow ? t('auth.adminTitle') : t('auth.welcomeTitle')}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('auth.welcomeSub')}</p>
        </div>

        {!isAdminFlow && (
          <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold dark:bg-ink-900">
            {(['signin', 'register'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setTab(k);
                  setError(null);
                }}
                aria-pressed={tab === k}
                className={`rounded-lg py-2 transition ${
                  tab === k ? 'bg-white shadow dark:bg-ink-700' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {k === 'signin' ? t('auth.signIn') : t('auth.register')}
              </button>
            ))}
          </div>
        )}

        {!isAdminFlow && (
          <>
            <button
              type="button"
              onClick={() => signIn('google', { callbackUrl })}
              className="btn-ghost w-full"
            >
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.500c3.500 0 6.600 1.200 9.100 3.600l6.800-6.800C35.800 2.400 30.300 0 24 0 14.600 0 6.500 5.400 2.600 13.200l7.900 6.100C12.400 13.600 17.700 9.500 24 9.500z" />
                <path fill="#4285F4" d="M46.500 24.500c0-1.600-.1-3.100-.4-4.500H24v9h12.700c-.6 3-2.200 5.500-4.700 7.200l7.600 5.900c4.400-4.100 6.900-10.100 6.900-17.600z" />
                <path fill="#FBBC05" d="M10.500 28.700A14.500 14.500 0 0 1 9.500 24c0-1.600.3-3.200.9-4.700l-7.900-6.100A24 24 0 0 0 0 24c0 3.900.9 7.500 2.600 10.800l7.900-6.100z" />
                <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.600-5.900c-2.100 1.400-4.900 2.300-8.300 2.300-6.300 0-11.600-4.100-13.500-9.800l-7.900 6.100C6.500 42.600 14.600 48 24 48z" />
              </svg>
              {t('auth.google')}
            </button>
            <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200 dark:bg-ink-600" />
              {t('auth.or')}
              <span className="h-px flex-1 bg-slate-200 dark:bg-ink-600" />
            </div>
          </>
        )}

        <form onSubmit={submit} className="space-y-3">
          {tab === 'register' && !isAdminFlow && (
            <div>
              <label htmlFor="name" className="label">
                {t('auth.name')}
              </label>
              <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
            </div>
          )}
          <div>
            <label htmlFor="email" className="label">
              {t('auth.email')}
            </label>
            <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <div>
            <label htmlFor="password" className="label">
              {t('auth.password')}
            </label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
              minLength={tab === 'register' ? 8 : undefined}
              required
            />
            {tab === 'register' && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('auth.passwordHint')}</p>
            )}
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? t('common.loading') : tab === 'register' && !isAdminFlow ? t('auth.register') : t('auth.signIn')}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

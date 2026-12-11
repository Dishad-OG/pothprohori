'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useI18n } from '@/lib/i18n/I18nProvider';

type Contact = { id: string; name: string; relationship: string; phone: string; email: string | null };

const RELATIONS = ['family', 'spouse', 'friend', 'colleague', 'neighbor', 'other'] as const;

export default function ProfilePage() {
  const { t, num } = useI18n();
  const { data: session } = useSession();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [max, setMax] = useState(5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', relationship: 'family', phone: '', email: '' });

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/contacts', { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        setContacts(d.contacts);
        setMax(d.max);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, relationship: t(`contacts.rel.${form.relationship}`) }),
      });
      if (res.status === 400) {
        const d = await res.json().catch(() => ({}));
        setError(d.error === 'phone' ? t('contacts.invalidPhone') : t('common.error'));
        return;
      }
      if (res.status === 409) {
        setError(t('contacts.limit'));
        return;
      }
      if (!res.ok) throw new Error();
      setForm({ name: '', relationship: 'family', phone: '', email: '' });
      await load();
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    await fetch(`/api/contacts?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await load();
  };

  const full = contacts.length >= max;

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">{t('contacts.title')}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('contacts.subtitle')}</p>
        {session?.user && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t('contacts.account')}: {session.user.name || session.user.email}
          </p>
        )}
      </div>

      <section className="card mb-5 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">
            {num(contacts.length)}/{num(max)} {t('contacts.count')}
          </h2>
        </div>
        {loading ? (
          <p className="text-sm text-slate-500">{t('common.loading')}</p>
        ) : contacts.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('contacts.empty')}</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-ink-600">
            {contacts.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="truncate font-semibold">
                    {c.name} <span className="text-sm font-normal text-slate-500 dark:text-slate-400">· {c.relationship}</span>
                  </div>
                  <div className="truncate text-sm text-slate-600 dark:text-slate-300">
                    {c.phone}
                    {c.email ? ` · ${c.email}` : ''}
                  </div>
                </div>
                <button onClick={() => remove(c.id)} className="btn-ghost !px-3 !py-1.5 text-red-600 dark:text-red-400">
                  {t('common.delete')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-4">
        <h2 className="mb-3 font-semibold">{t('contacts.add')}</h2>
        {full ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('contacts.limit')}</p>
        ) : (
          <form onSubmit={add} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="c-name" className="label">
                {t('contacts.name')}
              </label>
              <input id="c-name" className="input" required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label htmlFor="c-rel" className="label">
                {t('contacts.relationship')}
              </label>
              <select id="c-rel" className="input" value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })}>
                {RELATIONS.map((r) => (
                  <option key={r} value={r}>
                    {t(`contacts.rel.${r}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="c-phone" className="label">
                {t('contacts.phone')}
              </label>
              <input id="c-phone" type="tel" className="input" required inputMode="tel" placeholder="01712345678" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label htmlFor="c-email" className="label">
                {t('contacts.email')}
              </label>
              <input id="c-email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-200 sm:col-span-2">
                {error}
              </p>
            )}
            <div className="sm:col-span-2">
              <button type="submit" disabled={busy} className="btn-primary w-full sm:w-auto">
                {busy ? t('common.loading') : t('contacts.add')}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

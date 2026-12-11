'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { LatLng } from '@/lib/geo';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { localSuggest, popularSuggest } from '@/lib/places';
import { searchPlaces, type Suggestion } from '@/lib/routing';

type Props = {
  id: string;
  label: string;
  badge: 'A' | 'B';
  value: string;
  placeholder: string;
  onValue: (v: string) => void;
  onPick: (s: { p: LatLng; label: string }) => void;
  onLocate: () => void;
  locateTitle: string;
};

type Item = { kind: 'locate' } | { kind: 'place'; s: Suggestion };

const DEBOUNCE_MS = 300;
const MIN_CHARS = 2;

/**
 * Google-Maps-style search box. While typing it queries OpenStreetMap Nominatim for all of
 * Bangladesh (300 ms debounce, in-flight requests cancelled). Focused and empty, it offers
 * "use my current location" and popular Dhaka shortcuts.
 */
export function PlaceInput({ id, label, badge, value, placeholder, onValue, onPick, onLocate, locateTitle }: Props) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [remote, setRemote] = useState<Suggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(false);
  const [active, setActive] = useState(-1);
  const typing = useRef(false);
  const cache = useRef(new Map<string, Suggestion[]>());

  const q = value.trim();

  // Debounced Nominatim lookup (only for text the user typed, not names filled in by the app).
  useEffect(() => {
    if (!typing.current || q.length < MIN_CHARS) {
      setRemote([]);
      setSearching(false);
      setFailed(false);
      setDone(false);
      return;
    }
    const cached = cache.current.get(q.toLowerCase());
    if (cached) {
      setRemote(cached);
      setSearching(false);
      setFailed(false);
      setDone(true);
      return;
    }
    const ac = new AbortController();
    setSearching(true);
    setDone(false);
    const timer = window.setTimeout(async () => {
      try {
        const list = await searchPlaces(q, ac.signal);
        if (ac.signal.aborted) return;
        cache.current.set(q.toLowerCase(), list);
        setRemote(list);
        setFailed(false);
      } catch {
        if (ac.signal.aborted) return;
        setRemote([]);
        setFailed(true);
      } finally {
        if (!ac.signal.aborted) {
          setSearching(false);
          setDone(true);
        }
      }
    }, DEBOUNCE_MS);
    return () => {
      ac.abort();
      window.clearTimeout(timer);
    };
  }, [q]);

  const items: Item[] = useMemo(() => {
    if (q.length === 0) {
      return [{ kind: 'locate' }, ...popularSuggest(lang).map((s): Item => ({ kind: 'place', s }))];
    }
    if (!typing.current) return [];
    // Built-in Dhaka areas only back up the search when the online lookup is unavailable.
    const list = failed ? localSuggest(q, lang, 8) : remote;
    return list.map((s): Item => ({ kind: 'place', s }));
  }, [q, remote, failed, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickItem = (it: Item) => {
    setOpen(false);
    setActive(-1);
    if (it.kind === 'locate') {
      typing.current = false;
      onLocate();
      return;
    }
    typing.current = false;
    setRemote([]);
    onValue(it.s.label);
    onPick({ p: it.s.p, label: it.s.label });
  };

  const showList = open && (items.length > 0 || searching || (q.length >= MIN_CHARS && typing.current && done));
  const listId = `${id}-list`;

  return (
    <div className="relative">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${
            badge === 'A' ? 'bg-brand-600' : 'bg-blue-700'
          }`}
          aria-hidden="true"
        >
          {badge}
        </span>

        <div className="relative min-w-0 flex-1">
          <input
            id={id}
            className="input pr-9"
            value={value}
            placeholder={placeholder}
            autoComplete="off"
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
            onFocus={() => setOpen(true)}
            onBlur={() => window.setTimeout(() => setOpen(false), 150)}
            onChange={(e) => {
              typing.current = true;
              setActive(-1);
              setOpen(true);
              onValue(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setOpen(true);
                setActive((a) => (items.length ? (a + 1) % items.length : -1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => (items.length ? (a <= 0 ? items.length - 1 : a - 1) : -1));
              } else if (e.key === 'Enter' && open && items.length) {
                e.preventDefault();
                pickItem(items[active >= 0 ? active : q.length ? 0 : -1] ?? items[0]);
              } else if (e.key === 'Escape') {
                setOpen(false);
              }
            }}
          />
          {searching && (
            <span
              role="status"
              aria-label={t('map.searching')}
              className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600 dark:border-ink-600 dark:border-t-brand-400"
            />
          )}
        </div>

        <button type="button" onClick={onLocate} className="btn-ghost shrink-0 !px-3" title={locateTitle} aria-label={locateTitle}>
          ◎
        </button>
      </div>

      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="card absolute left-10 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto py-1 shadow-xl scrollbar-thin"
        >
          {q.length === 0 && items.length > 0 && (
            <li className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              {t('map.popular')}
            </li>
          )}
          {items.map((it, i) => {
            const isActive = i === active;
            return (
              <li key={it.kind === 'locate' ? 'locate' : it.s.id} id={`${id}-opt-${i}`} role="option" aria-selected={isActive}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pickItem(it)}
                  className={`flex w-full items-start gap-2.5 px-3 py-2 text-left text-sm ${
                    isActive ? 'bg-slate-100 dark:bg-ink-700' : 'hover:bg-slate-50 dark:hover:bg-ink-700'
                  }`}
                >
                  {it.kind === 'locate' ? (
                    <>
                      <span aria-hidden="true" className="mt-0.5 text-blue-600">
                        ◎
                      </span>
                      <span className="font-semibold text-blue-700 dark:text-sky-300">{t('map.useCurrent')}</span>
                    </>
                  ) : (
                    <>
                      <span aria-hidden="true" className="mt-0.5">
                        {it.s.icon ?? '📍'}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{it.s.label}</span>
                        {it.s.sub && (
                          <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{it.s.sub}</span>
                        )}
                      </span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
          {searching && items.length === 0 && (
            <li className="px-3 py-2 text-xs text-slate-500">{t('map.searching')}</li>
          )}
          {!searching && done && failed && (
            <li className="px-3 py-2 text-xs text-amber-700 dark:text-amber-300">{t('map.searchFailed')}</li>
          )}
          {!searching && done && !failed && items.length === 0 && q.length >= MIN_CHARS && (
            <li className="px-3 py-2 text-xs text-slate-500">{t('map.noResults')}</li>
          )}
        </ul>
      )}
    </div>
  );
}

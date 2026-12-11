'use client';

import { SessionProvider } from 'next-auth/react';
import { ThemeProvider } from 'next-themes';
import { I18nProvider } from '@/lib/i18n/I18nProvider';
import { AppStateProvider } from './AppState';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <I18nProvider>
          <AppStateProvider>{children}</AppStateProvider>
        </I18nProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}

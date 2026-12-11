import type { Metadata, Viewport } from 'next';
import { Hind_Siliguri } from 'next/font/google';
import './globals.css';
import 'leaflet/dist/leaflet.css';
import { Providers } from '@/components/Providers';
import { Header } from '@/components/Header';
import { SosControl } from '@/components/SosControl';

const hind = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hind',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'পথপ্রহরী · PothProhori', template: '%s · PothProhori' },
  description:
    'পথপ্রহরী – নিরাপদ পথে, নিশ্চিত যাত্রা। ঢাকার জন্য নিরাপদ নেভিগেশন, কমিউনিটি বিপদ রিপোর্ট ও জরুরি SOS। PothProhori – Safe Paths, Assured Journey. Safer navigation, community hazard reports and emergency SOS for Dhaka.',
  applicationName: 'PothProhori',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1220' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning className={hind.variable}>
      <body className="font-sans">
        <Providers>
          <div className="flex h-[100dvh] flex-col">
            <Header />
            <main className="relative min-h-0 flex-1 overflow-y-auto">{children}</main>
          </div>
          <SosControl />
        </Providers>
      </body>
    </html>
  );
}

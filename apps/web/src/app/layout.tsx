import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AmbientAudioProvider } from '@/components/AmbientAudioProvider';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://staging.puranakosh.in';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Puranakosh — Open Indian Heritage & Epigraphy Encyclopedia',
    template: '%s | Puranakosh',
  },
  description:
    'Open-source, non-profit digital heritage encyclopedia uniting ASI-verified archaeology, epigraphy, Vedic heritage, and Sthala Puranas.',
  openGraph: {
    type: 'website',
    siteName: 'Puranakosh',
    locale: 'en_IN',
  },
  twitter: {
    card: 'summary_large_image',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Puranakosh',
  },
};

export const viewport: Viewport = {
  themeColor: '#070b1a',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-amber-400/30">
        <AmbientAudioProvider>{children}</AmbientAudioProvider>
      </body>
    </html>
  );
}

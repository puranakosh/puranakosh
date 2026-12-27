import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Puranakosh — Open Heritage Encyclopedia',
  description:
    'Open-source, non-profit digital heritage encyclopedia uniting ASI-verified archaeology, epigraphy, Vedic heritage, and Sthala Puranas.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-amber-400/30">{children}</body>
    </html>
  );
}

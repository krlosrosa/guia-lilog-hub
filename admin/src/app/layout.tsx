import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';

import { GoogleAnalyticsProvider } from '~/components/analytics/google-analytics';
import { QueryProvider } from '~/app/providers/query-provider';
import { env } from '~/env';

import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'Guia Comercial — Admin',
  description: 'Gestão do estabelecimento, franquia e super admin',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} font-sans`}>
      <body className={`${inter.className} antialiased`}>
        <QueryProvider>{children}</QueryProvider>
        {env.NEXT_PUBLIC_GA_ID ? (
          <GoogleAnalyticsProvider measurementId={env.NEXT_PUBLIC_GA_ID} />
        ) : null}
      </body>
    </html>
  );
}

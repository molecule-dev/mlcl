import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

import '../index.css'
import '../theme.css'
import { APP_DESCRIPTION, APP_NAME, BRAND_COLOR } from '../branding.js'
import { Providers } from './providers.js'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: APP_NAME,
  description: APP_DESCRIPTION,
  icons: {
    icon: '/favicon.svg',
    apple: '/icons/icon-192.svg',
  },
  openGraph: {
    title: APP_NAME,
    description: APP_DESCRIPTION,
    images: ['/og-image.svg'],
  },
  twitter: {
    card: 'summary_large_image',
    title: APP_NAME,
    description: APP_DESCRIPTION,
    images: ['/og-image.svg'],
  },
}

export const viewport: Viewport = {
  themeColor: BRAND_COLOR,
}

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}

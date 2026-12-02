import './globals.css'
import { Providers } from './providers'

export const metadata = {
  title: 'Hoppocampus — Creator NFT Marketplace',
  description: 'Discover, collect and trade exceptional onchain digital art.'
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}

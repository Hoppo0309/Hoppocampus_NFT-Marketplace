'use client'

import Link from 'next/link'
import { useAccount, useConnect, useDisconnect } from 'wagmi'
import { UiIcon } from '../../components/ui-icon'

export default function ProfilePage() {
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const { disconnect } = useDisconnect()

  return (
    <main className="route-shell">
      <header className="route-nav">
        <Link className="brand" href="/"><span className="brand-mark">H</span><span>Hoppocampus</span></Link>
        <Link className="button button-secondary" href="/"><UiIcon name="arrow-left" />Back to home</Link>
      </header>
      <section className="route-hero">
        <p className="eyebrow"><span /> Profile</p>
        <h1>Your onchain library.</h1>
        <p>Review wallet identity, owned NFTs and marketplace activity.</p>
      </section>
      {isConnected ? (
        <section className="profile-panel">
          <div className="profile-avatar">{address?.slice(2, 4).toUpperCase()}</div>
          <div><p>Connected wallet</p><h2>{address}</h2></div>
          <button className="button button-secondary" onClick={() => disconnect()}><UiIcon name="wallet" />Disconnect</button>
        </section>
      ) : (
        <section className="route-placeholder">
          <div className="state-icon">H</div>
          <h2>Connect to view your profile</h2>
          <button className="button button-primary" onClick={() => connectors[0] && connect({ connector: connectors[0] })} disabled={!connectors.length}><UiIcon name="wallet" />Connect wallet</button>
        </section>
      )}
    </main>
  )
}

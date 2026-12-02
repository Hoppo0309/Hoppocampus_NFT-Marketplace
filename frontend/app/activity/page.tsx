 'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { UiIcon } from '../../components/ui-icon'
import { getNetworkLabel } from '../../lib/chainConfig'

type Activity = {
  id: string
  chainId: number
  type: string
  actor: string
  txHash: string
  blockNumber: string | bigint
  createdAt: string
}

export default function ActivityPage() {
  const [activity, setActivity] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
    fetch(`${apiUrl}/api/activity`)
      .then((response) => response.ok ? response.json() : [])
      .then((items: Activity[]) => setActivity(Array.isArray(items) ? items : []))
      .catch(() => setActivity([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <main className="route-shell">
      <header className="route-nav">
        <Link className="brand" href="/"><span className="brand-mark">H</span><span>Hoppocampus</span></Link>
        <Link className="button button-secondary" href="/"><UiIcon name="arrow-left" />Back to home</Link>
      </header>
      <section className="route-hero">
        <p className="eyebrow"><span /> Activity</p>
        <h1>Every move, onchain.</h1>
        <p>Sales, listings, offers and transfers as they are confirmed.</p>
      </section>
      {loading ? (
        <section className="route-placeholder"><div className="state-icon">⌁</div><h2>Loading activity</h2></section>
      ) : activity.length ? (
        <section className="activity-feed">
          {activity.map((item) => (
            <article key={item.id}>
              <span className="activity-type">{item.type} · {getNetworkLabel(item.chainId)}</span>
              <div><strong>{item.actor.slice(0, 6)}…{item.actor.slice(-4)}</strong><small>Transaction {item.txHash.slice(0, 10)}…</small></div>
              <time>{new Date(item.createdAt).toLocaleString()}</time>
            </article>
          ))}
        </section>
      ) : (
        <section className="route-placeholder">
          <div className="state-icon">•</div>
          <h2>Waiting for market activity</h2>
          <p>The activity feed updates from marketplace and NFT events.</p>
        </section>
      )}
    </main>
  )
}

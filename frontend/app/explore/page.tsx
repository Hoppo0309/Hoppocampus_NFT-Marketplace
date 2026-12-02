 'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

type Listing = {
  listingId: string
  nft: { tokenId: string; collection: { id: string; name?: string | null } }
}

export default function ExplorePage() {
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
    fetch(`${apiUrl}/api/listings`)
      .then((response) => response.ok ? response.json() : [])
      .then((items: Listing[]) => setListings(Array.isArray(items) ? items : []))
      .catch(() => setListings([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <main className="route-shell">
      <header className="route-nav">
        <Link className="brand" href="/"><span className="brand-mark">H</span><span>Hippocampus</span></Link>
        <Link className="button button-secondary" href="/">Back to home</Link>
      </header>
      <section className="route-hero">
        <p className="eyebrow"><span /> Marketplace</p>
        <h1>Explore the collection.</h1>
        <p>Browse indexed NFTs, compare live fixed-price listings and discover creator collections.</p>
      </section>
      {loading ? (
        <section className="route-placeholder"><div className="state-icon">⌁</div><h2>Loading marketplace</h2></section>
      ) : listings.length ? (
        <section className="grid route-grid">
          {listings.map((listing, index) => (
            <Link
              className="nft-card"
              href={`/nft/${listing.nft.collection.id}/${listing.nft.tokenId}?listing=${listing.listingId}`}
              key={listing.listingId}
            >
              <div className={`nft-art art-${(index % 4) + 1}`}><div className="nft-shape shape-a" /><div className="nft-shape shape-b" /><span className="token-number">#{listing.nft.tokenId}</span></div>
              <div className="nft-details"><p>{listing.nft.collection.name || 'Hippocampus Collection'}</p><h3>Digital Artifact #{listing.nft.tokenId}</h3></div>
            </Link>
          ))}
        </section>
      ) : (
        <section className="route-placeholder">
          <div className="state-icon">↗</div>
          <h2>Live listings will appear here</h2>
          <p>Connect the backend indexer or refresh after your first ListingCreated event.</p>
          <Link className="button button-primary" href="/#marketplace">Open marketplace</Link>
        </section>
      )}
    </main>
  )
}

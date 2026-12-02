'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useAccount, useConnect, useDisconnect } from 'wagmi'
import { UiIcon, type UiIconName } from '../components/ui-icon'

type Listing = {
  listingId: string
  chainId: number
  seller: string
  price: string
  paymentToken: string
  nft: {
    tokenId: string
    collection: { id: string; address?: string | null; name?: string | null }
  }
}

const categories = ['All', 'Art', 'Photography', 'Music', 'Collectibles']
const categoryIcons: Record<string, UiIconName> = {
  All: 'grid',
  Art: 'palette',
  Photography: 'camera',
  Music: 'music',
  Collectibles: 'layers'
}

function shortAddress(value?: string) {
  if (!value) return ''
  return `${value.slice(0, 6)}…${value.slice(-4)}`
}

function formatPrice(value: string) {
  const wei = BigInt(value)
  const whole = wei / 1_000_000_000_000_000_000n
  const remainder = wei % 1_000_000_000_000_000_000n
  if (remainder === 0n) return `${whole} ETH`
  const decimals = remainder.toString().padStart(18, '0').slice(0, 4).replace(/0+$/, '')
  return `${whole}.${decimals || '0'} ETH`
}

export default function Home() {
  const { address, isConnected } = useAccount()
  const { connect, connectors, isPending } = useConnect()
  const { disconnect } = useDisconnect()
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set())

  function toggleFavorite(key: string) {
    setFavorites((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  useEffect(() => {
    const controller = new AbortController()
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
    fetch(`${apiUrl}/api/listings`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`API returned ${response.status}`)
        return response.json()
      })
      .then((data: Listing[]) => setListings(Array.isArray(data) ? data : []))
      .catch((reason) => {
        if (reason.name !== 'AbortError') setError('Marketplace API is unavailable')
      })
      .finally(() => setLoading(false))
    return () => controller.abort()
  }, [])

  const filteredListings = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return listings
    return listings.filter((listing) =>
      [
        listing.nft.tokenId,
        listing.nft.collection.name,
        listing.nft.collection.address ?? listing.nft.collection.id,
        listing.seller
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    )
  }, [listings, search])

  return (
    <main className="site-shell">
      <nav className="topbar" aria-label="Primary navigation">
        <Link className="brand" href="/" aria-label="Hoppocampus home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32"><path d="M16 3C9.9 3 5 7.9 5 14c0 7.2 5.3 13.1 11 15 5.7-1.9 11-7.8 11-15C27 7.9 22.1 3 16 3Zm0 5.2c3.6 0 6.5 2.6 6.5 5.8 0 4.4-3.3 8.1-6.5 9.8-3.2-1.7-6.5-5.4-6.5-9.8 0-3.2 2.9-5.8 6.5-5.8Z"/></svg>
          </span>
          <span>Hoppocampus</span>
        </Link>

        <div className="desktop-links">
          <Link className="active" href="/">Discover</Link>
          <Link href="/explore">Explore</Link>
          <Link href="/collections">Collections</Link>
          <Link href="/activity">Activity</Link>
          <Link href="/profile">Profile</Link>
        </div>

        <div className="nav-actions">
          <Link className="icon-button mobile-hidden" href="/create" aria-label="Create an NFT"><UiIcon name="plus" /></Link>
          {isConnected ? (
            <button className="wallet-button" onClick={() => disconnect()} title="Disconnect wallet">
              <span className="status-dot" />
              <UiIcon name="wallet" />
              {shortAddress(address)}
            </button>
          ) : (
            <button
              className="wallet-button wallet-primary"
              disabled={isPending || connectors.length === 0}
              onClick={() => connectors[0] && connect({ connector: connectors[0] })}
            >
              <UiIcon name="wallet" />
              {isPending ? 'Connecting…' : 'Connect wallet'}
            </button>
          )}
        </div>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span /> The creator-owned marketplace</p>
          <h1>Own the art.<br /><em>Shape the culture.</em></h1>
          <p className="hero-lead">
            Discover exceptional digital art and connect directly with the creators building what comes next.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/explore">Explore collection <UiIcon name="arrow-up-right" /></Link>
            <Link className="button button-secondary" href="/create"><UiIcon name="sparkles" />Create NFT</Link>
          </div>
          <div className="market-stats">
            <div><strong>{listings.length}</strong><span>Live listings</span></div>
            <div><strong>Onchain</strong><span>Verified assets</span></div>
            <div><strong>ERC-721</strong><span>Standard</span></div>
          </div>
        </div>

      </section>

      <section className="marketplace" id="marketplace">
        <div className="market-header">
          <div>
            <p className="section-kicker">Curated marketplace</p>
            <h2>Live from the collection</h2>
          </div>
          <Link className="view-all" href="/explore">View all <UiIcon name="arrow-right" /></Link>
        </div>

        <div className="market-tools">
          <label className="search-box">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, creator or collection"
              aria-label="Search marketplace"
            />
          </label>
          <div className="category-list" aria-label="Artwork categories">
            {categories.map((item) => (
              <button
                key={item}
                className={category === item ? 'category active' : 'category'}
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
              >
                <UiIcon name={categoryIcons[item]} />
                {item}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid" aria-label="Loading listings">
            {[0, 1, 2, 3].map((item) => <div className="card skeleton" key={item}><div /><span /></div>)}
          </div>
        ) : error ? (
          <div className="state-panel">
            <div className="state-icon">⌁</div>
            <h3>Marketplace is connecting</h3>
            <p>{error}. Start the backend and PostgreSQL, then refresh to load indexed listings.</p>
            <button className="button button-secondary" onClick={() => window.location.reload()}><UiIcon name="refresh" />Try again</button>
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="state-panel">
            <div className="state-icon">◇</div>
            <h3>{search ? 'No matching assets' : 'The marketplace is ready'}</h3>
            <p>{search ? 'Try another name or clear your search.' : 'Deploy the contracts and run the indexer to publish your first live listing.'}</p>
            {search && <button className="button button-secondary" onClick={() => setSearch('')}><UiIcon name="x" />Clear search</button>}
          </div>
        ) : (
          <div className="grid">
            {filteredListings.map((listing, index) => {
              const collectionAddress = listing.nft.collection.address ?? listing.nft.collection.id
              const favoriteKey = `${listing.chainId}-${listing.nft.collection.id}-${listing.nft.tokenId}`
              const isFavorite = favorites.has(favoriteKey)
              return (
                <article className="nft-card" key={`${listing.chainId}-${listing.nft.collection.id}-${listing.listingId}`}>
                  <div className={`nft-art art-${(index % 4) + 1}`}>
                    <div className="nft-shape shape-a" />
                    <div className="nft-shape shape-b" />
                    <span className="token-number">#{listing.nft.tokenId}</span>
                    <button
                      className="heart"
                      type="button"
                      aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                      aria-pressed={isFavorite}
                      onClick={() => toggleFavorite(favoriteKey)}
                    >
                      <UiIcon name="heart" active={isFavorite} />
                    </button>
                  </div>
                  <div className="nft-details">
                    <div>
                      <p>{listing.nft.collection.name || 'Hoppocampus Collection'}</p>
                      <h3>Digital Artifact #{listing.nft.tokenId}</h3>
                    </div>
                    <div className="creator-row">
                      <span className="creator-avatar">{shortAddress(listing.seller).slice(0, 2)}</span>
                      <span>{shortAddress(listing.seller)}</span>
                      <span className="verified" title="Verified creator">✓</span>
                    </div>
                    <div className="price-row">
                      <div><span>Current price</span><strong>{formatPrice(listing.price)}</strong></div>
                      <Link className="buy-button" href={`/nft/${collectionAddress}/${listing.nft.tokenId}?listing=${listing.listingId}&chainId=${listing.chainId}`}>View item <UiIcon name="arrow-right" /></Link>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </main>
  )
}

 'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { UiIcon } from '../../components/ui-icon'
import { getIpfsGatewayUrl, resolveIpfsUri } from '../../lib/ipfs'
import { getNetworkLabel } from '../../lib/chainConfig'

type Collection = {
  id: string
  address?: string | null
  chainId: number
  name?: string | null
  symbol?: string | null
  metadata?: string | null
  imageUrl?: string
}

export default function CollectionsPage() {
  const [collections, setCollections] = useState<Collection[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
    let active = true

    async function loadCollections() {
      try {
        const response = await fetch(`${apiUrl}/api/collections`)
        if (!response.ok) throw new Error(`Collections API returned ${response.status}.`)
        const items = await response.json() as Collection[]
        const apiOrigin = new URL(apiUrl).origin
        const enriched = await Promise.all(items.map(async (collection) => {
          if (!collection.metadata) return collection
          try {
            const isIpfs = collection.metadata.startsWith('ipfs://')
            const metadataUrl = new URL(resolveIpfsUri(collection.metadata))
            const expectedOrigin = isIpfs
              ? new URL(getIpfsGatewayUrl()).origin
              : apiOrigin
            if (metadataUrl.origin !== expectedOrigin) return collection
            const metadataResponse = await fetch(metadataUrl)
            if (!metadataResponse.ok) throw new Error(`Metadata request returned ${metadataResponse.status}.`)
            const metadata = await metadataResponse.json() as { image?: unknown }
            if (typeof metadata.image !== 'string') return collection
            const imageUrl = resolveIpfsUri(metadata.image)
            const resolvedImage = new URL(imageUrl)
            if (!metadata.image.startsWith('ipfs://') && resolvedImage.origin !== apiOrigin) {
              return collection
            }
            return { ...collection, imageUrl }
          } catch (reason) {
            console.error(`Could not load metadata for collection ${collection.id}:`, reason)
            return collection
          }
        }))

        if (active) setCollections(enriched)
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'Could not load collections.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadCollections()
    return () => { active = false }
  }, [])

  return (
    <main className="route-shell">
      <header className="route-nav">
        <Link className="brand" href="/"><span className="brand-mark">H</span><span>Hoppocampus</span></Link>
        <Link className="button button-secondary" href="/"><UiIcon name="arrow-left" />Back to home</Link>
      </header>
      <section className="route-hero">
        <p className="eyebrow"><span /> Collections</p>
        <h1>Curated worlds.</h1>
        <p>Collections indexed from deployed ERC-721 contracts.</p>
      </section>
      {loading ? (
        <section className="route-placeholder"><div className="state-icon">⌁</div><h2>Loading collections</h2></section>
      ) : error ? (
        <section className="route-placeholder" role="alert"><div className="state-icon">!</div><h2>Could not load collections</h2><p>{error}</p></section>
      ) : collections.length ? (
        <section className="collection-grid">
          {collections.map((collection) => (
            <article className="collection-card" key={collection.id}>
              <div className="collection-art">
                {collection.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={collection.imageUrl} alt={`${collection.name || 'Collection'} artwork`} />
                ) : <div />}
              </div>
              <div className="collection-card-copy"><span>{collection.symbol || 'NFT'} · {getNetworkLabel(collection.chainId)}</span><h2>{collection.name || 'Hoppocampus Collection'}</h2><p>{(collection.address ?? collection.id).slice(0, 6)}…{(collection.address ?? collection.id).slice(-4)}</p></div>
            </article>
          ))}
        </section>
      ) : (
        <section className="route-placeholder">
          <div className="state-icon">◇</div>
          <h2>No collections indexed yet</h2>
          <p>Deploy an ERC-721 collection and mint an NFT to begin building the catalogue.</p>
        </section>
      )}
    </main>
  )
}

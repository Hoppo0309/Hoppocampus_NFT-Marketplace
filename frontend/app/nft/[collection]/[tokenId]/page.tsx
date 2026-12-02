'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useAccount, useConnect, useWaitForTransactionReceipt, useWriteContract } from 'wagmi'
import { formatEther } from 'viem'
import { marketplaceAbi } from '../../../../lib/marketplace'
import { erc20Abi } from '../../../../lib/erc20'

type Listing = {
  listingId: string
  seller: string
  price: string
  paymentToken: string
  nft: { tokenId: string; collection: { id: string; name?: string | null } }
}

export default function NFTPage() {
  const params = useParams<{ collection: string; tokenId: string }>()
  const listingId = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('listing')
  const { isConnected, address } = useAccount()
  const { connect, connectors } = useConnect()
  const [listing, setListing] = useState<Listing | null>(null)
  const [status, setStatus] = useState('')
  const [erc20Approved, setErc20Approved] = useState(false)
  const { writeContract: writeBuy, data: buyHash, isPending: isBuying } = useWriteContract()
  const { writeContract: writeApprove, data: approvalHash, isPending: isApproving } = useWriteContract()
  const { isLoading: isConfirmingBuy, isSuccess: buySuccess } = useWaitForTransactionReceipt({ hash: buyHash })
  const { isLoading: isConfirmingApproval, isSuccess: approvalSuccess } = useWaitForTransactionReceipt({ hash: approvalHash })

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
    fetch(`${apiUrl}/api/listings`)
      .then((response) => response.ok ? response.json() : [])
      .then((items: Listing[]) => setListing(
        items.find((item) =>
          item.listingId === listingId &&
          item.nft.collection.id.toLowerCase() === params.collection.toLowerCase() &&
          item.nft.tokenId === params.tokenId
        ) ?? null
      ))
      .catch(() => setListing(null))
  }, [listingId, params.collection, params.tokenId])

  useEffect(() => {
    if (approvalSuccess) {
      setErc20Approved(true)
      setStatus('Token approved. Confirm purchase to continue.')
    }
  }, [approvalSuccess])

  useEffect(() => {
    if (buySuccess) setStatus('Purchase confirmed.')
  }, [buySuccess])

  function buy() {
    if (!listing) return
    const marketplace = process.env.NEXT_PUBLIC_MARKETPLACE_ADDRESS as `0x${string}`
    if (!marketplace || marketplace === '0x0000000000000000000000000000000000000000') {
      setStatus('Set NEXT_PUBLIC_MARKETPLACE_ADDRESS before purchasing.')
      return
    }
    if (listing.paymentToken !== '0x0000000000000000000000000000000000000000') {
      if (!erc20Approved) {
        setStatus('Approve this payment token in your wallet.')
        writeApprove({
          address: listing.paymentToken as `0x${string}`,
          abi: erc20Abi,
          functionName: 'approve',
          args: [marketplace, BigInt(listing.price)]
        })
        return
      }
      setStatus('Confirm the ERC-20 purchase in your wallet.')
      writeBuy({
        address: marketplace,
        abi: marketplaceAbi,
        functionName: 'buy',
        args: [BigInt(listing.listingId)]
      })
      return
    }
    setStatus('Confirm the transaction in your wallet.')
    writeBuy({
      address: marketplace,
      abi: marketplaceAbi,
      functionName: 'buy',
      args: [BigInt(listing.listingId)],
      value: BigInt(listing.price)
    })
  }

  const collectionName = listing?.nft.collection.name || 'Hippocampus Collection'
  const isNativeListing = listing?.paymentToken === '0x0000000000000000000000000000000000000000'
  const price = listing
    ? isNativeListing
      ? `${formatEther(BigInt(listing.price))} ETH`
      : 'ERC-20'
    : '0'

  return (
    <main className="route-shell nft-detail-shell">
      <header className="route-nav">
        <Link className="brand" href="/"><span className="brand-mark">H</span><span>Hippocampus</span></Link>
        <Link className="button button-secondary" href="/explore">Back to explore</Link>
      </header>

      <section className="nft-detail">
        <div className="nft-detail-art">
          <div className="detail-orbit orbit-a" />
          <div className="detail-orbit orbit-b" />
          <div className="detail-core" />
          <span>#{params.tokenId}</span>
        </div>

        <div className="nft-detail-copy">
          <p className="eyebrow"><span /> {collectionName}</p>
          <h1>Digital Artifact #{params.tokenId}</h1>
          <p className="detail-description">
            A verified ERC-721 asset from {collectionName}. Ownership and settlement are secured by the Hippocampus marketplace contract.
          </p>

          <dl className="detail-meta">
            <div><dt>Collection</dt><dd>{params.collection.slice(0, 6)}…{params.collection.slice(-4)}</dd></div>
            <div><dt>Token ID</dt><dd>{params.tokenId}</dd></div>
            <div><dt>Network</dt><dd>Configured chain</dd></div>
          </dl>

          {listing ? (
            <div className="purchase-panel">
              <div><span>Current price</span><strong>{price}</strong></div>
              {isConnected ? (
                <button
                  className="button button-primary"
                  onClick={buy}
                  disabled={isBuying || isConfirmingBuy || isApproving || isConfirmingApproval}
                >
                  {isApproving || isConfirmingApproval
                    ? 'Approving…'
                    : isBuying || isConfirmingBuy
                      ? 'Confirming…'
                      : listing.paymentToken === '0x0000000000000000000000000000000000000000'
                        ? 'Buy now'
                        : erc20Approved
                          ? 'Confirm purchase'
                          : 'Approve & buy'}
                </button>
              ) : (
                <button
                  className="button button-primary"
                  onClick={() => connectors[0] && connect({ connector: connectors[0] })}
                  disabled={!connectors.length}
                >
                  Connect to buy
                </button>
              )}
            </div>
          ) : (
            <div className="purchase-panel unavailable">
              <div><span>Status</span><strong>Not currently listed</strong></div>
            </div>
          )}

          {status && <p className="transaction-status" role="status">{status}</p>}
        </div>
      </section>
    </main>
  )
}

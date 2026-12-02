'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { ChangeEvent, DragEvent, FormEvent } from 'react'
import {
  useAccount,
  useChainId,
  useConnect,
  usePublicClient,
  useSwitchChain,
  useWriteContract
} from 'wagmi'
import { anvil, mainnet, sepolia } from 'wagmi/chains'
import { decodeEventLog, type Address } from 'viem'
import { UiIcon } from '../../components/ui-icon'
import { factoryAbi } from '../../lib/factory'
import {
  defaultChainId,
  getFactoryAddress,
  supportedNetworks
} from '../../lib/chainConfig'

type Flow = 'choose' | 'collection' | 'drop' | 'success'

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('Could not read the selected image.'))
    reader.onerror = () => reject(new Error('Could not read the selected image.'))
    reader.readAsDataURL(file)
  })
}

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

export default function CreatePage() {
  const [flow, setFlow] = useState<Flow>('choose')
  const [name, setName] = useState('')
  const [symbol, setSymbol] = useState('')
  const [description, setDescription] = useState('')
  const [royaltyPercent, setRoyaltyPercent] = useState('5')
  const [image, setImage] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [createdAddress, setCreatedAddress] = useState<Address | null>(null)
  const [transactionHash, setTransactionHash] = useState<`0x${string}` | null>(null)
  const [selectedChainId, setSelectedChainId] = useState<number>(defaultChainId)
  const [isDeploying, setIsDeploying] = useState(false)

  const { address, isConnected } = useAccount()
  const currentChainId = useChainId()
  const { connect, connectors, isPending: isConnecting } = useConnect()
  const { switchChainAsync, isPending: isSwitching } = useSwitchChain()
  const { writeContractAsync } = useWriteContract()
  const publicClient = usePublicClient({ chainId: selectedChainId })
  const selectedNetwork = supportedNetworks.find(({ chain }) => chain.id === selectedChainId) ?? supportedNetworks[0]

  useEffect(() => {
    if (!image) {
      setPreviewUrl('')
      return
    }
    const objectUrl = URL.createObjectURL(image)
    setPreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [image])

  function chooseImage(file?: File) {
    setError('')
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type)) {
      setError('Choose a PNG, JPG, GIF or WEBP image.')
      return
    }
    if (file.size > 40 * 1024 * 1024) {
      setError('Choose an image smaller than 40 MB.')
      return
    }
    setImage(file)
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    chooseImage(event.target.files?.[0])
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    chooseImage(event.dataTransfer.files[0])
  }

  async function deployCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setStatus('')

    if (!isConnected || !address) {
      setError('Connect an EVM wallet before deploying your collection.')
      return
    }
    if (!name.trim() || !symbol.trim() || !image) {
      setError('Add a collection image, contract name and token symbol.')
      return
    }
    if (!supportedNetworks.some(({ chain }) => chain.id === selectedChainId)) {
      setError('The selected network is not supported.')
      return
    }

    const factoryAddress = getFactoryAddress(selectedChainId)
    if (!factoryAddress) {
      const variable = selectedChainId === anvil.id
        ? 'NEXT_PUBLIC_ANVIL_FACTORY_ADDRESS'
        : selectedChainId === sepolia.id
          ? 'NEXT_PUBLIC_SEPOLIA_FACTORY_ADDRESS'
          : 'NEXT_PUBLIC_MAINNET_FACTORY_ADDRESS'
      setError(`Factory address is missing or invalid. Set ${variable} after deploying the contracts.`)
      return
    }
    if (!publicClient) {
      setError('The selected network RPC is unavailable.')
      return
    }

    if (
      selectedChainId === mainnet.id &&
      !window.confirm('Ethereum Mainnet uses real ETH and transactions cannot be reversed. Continue?')
    ) {
      return
    }

    setIsDeploying(true)
    try {
      if (currentChainId !== selectedChainId) {
        setStatus(`Switching your wallet to ${selectedNetwork.label}…`)
        await switchChainAsync({ chainId: selectedChainId })
      }

      setStatus('Uploading collection artwork and metadata…')
      const imageDataUrl = await readAsDataUrl(image)
      const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
      const metadataResponse = await fetch(`${apiUrl}/api/metadata/collections`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          imageDataUrl
        })
      })
      const metadataResult = await metadataResponse.json() as { metadataUri?: string; error?: string }
      if (!metadataResponse.ok || !metadataResult.metadataUri) {
        throw new Error(metadataResult.error ?? 'The API could not store collection metadata.')
      }

      setStatus('Confirm collection deployment in your wallet…')
      const hash = await writeContractAsync({
        address: factoryAddress as Address,
        abi: factoryAbi,
        functionName: 'createCollection',
        args: [
          name.trim(),
          symbol.trim().toUpperCase(),
          address,
          BigInt(Math.round(Number(royaltyPercent) * 100)),
          metadataResult.metadataUri
        ],
        chainId: selectedChainId
      })
      setTransactionHash(hash)
      setStatus(`Waiting for ${selectedNetwork.label} to confirm the transaction…`)

      const receipt = await publicClient.waitForTransactionReceipt({ hash })
      if (receipt.status !== 'success') {
        throw new Error('The collection deployment transaction reverted.')
      }
      const factoryLog = receipt.logs.find(
        (log) => log.address.toLowerCase() === factoryAddress.toLowerCase()
      )
      if (!factoryLog) {
        throw new Error('Transaction confirmed, but the factory did not emit CollectionCreated.')
      }
      const decoded = decodeEventLog({
        abi: factoryAbi,
        eventName: 'CollectionCreated',
        data: factoryLog.data,
        topics: factoryLog.topics
      })
      setCreatedAddress(decoded.args.collection)
      setStatus('Collection deployed successfully.')
      setFlow('success')
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Collection deployment failed.'
      setError(message)
      setStatus('')
    } finally {
      setIsDeploying(false)
    }
  }

  return (
    <main className="create-experience">
      <header className="create-topbar">
        <Link className="create-brand" href="/">
          <span className="create-brand-mark">H</span>
          <span>Hoppocampus</span>
        </Link>
        {flow === 'choose' ? (
          <button className="create-new-button" onClick={() => setFlow('collection')}><UiIcon name="plus" /><span>Create new</span></button>
        ) : (
          <button className="create-back-button" onClick={() => setFlow('choose')} aria-label="Back to create options">
            <UiIcon name="arrow-left" /><span>Back</span>
          </button>
        )}
      </header>

      {flow === 'choose' && (
        <section className="create-choice">
          <p className="create-kicker">Creator studio</p>
          <h1>Create your first collection</h1>
          <p className="create-choice-subtitle">Bring your artwork and community onchain.</p>
          <div className="create-choice-cards">
            <article className="create-choice-card">
              <span className="create-step">ERC-721 COLLECTION</span>
              <h2>Create a collection</h2>
              <p>Deploy a collection contract, upload its artwork and own every NFT you mint.</p>
              <button className="create-blue-button" onClick={() => setFlow('collection')}>Get started <UiIcon name="arrow-right" /></button>
            </article>
            <article className="create-choice-card">
              <span className="create-step">SCHEDULED MINT</span>
              <h2>Launch a drop</h2>
              <p>Let your audience mint on a schedule with configurable supply and reveal settings.</p>
              <button className="create-outline-button" onClick={() => setFlow('drop')}><UiIcon name="layers" />Set up a drop</button>
            </article>
          </div>
          <p className="linked-wallet-prompt">Already have a collection?</p>
          <Link className="linked-wallet-link" href="/profile"><UiIcon name="wallet" />Check linked wallets</Link>
        </section>
      )}

      {flow === 'collection' && (
        <>
          <div className="create-breadcrumb">
            <button onClick={() => setFlow('choose')}><UiIcon name="arrow-left" />Create Collection</button>
            <span>›</span>
            <strong>Deploy Smart Contract</strong>
          </div>
          <section className="collection-builder">
            <aside className="collection-preview-panel">
              <label className="collection-image-label" htmlFor="collection-image">Collection Image <span title="Shown on your collection page">ⓘ</span></label>
              <label
                className={`upload-dropzone ${previewUrl ? 'has-image' : ''}`}
                htmlFor="collection-image"
                onDragOver={(event) => event.preventDefault()}
                onDrop={onDrop}
              >
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewUrl} alt="Collection artwork preview" />
                ) : (
                  <>
                    <span className="upload-icon"><UiIcon name="upload" /></span>
                    <span><strong>Click to upload</strong> or drag and drop</span>
                    <small>PNG, JPG, GIF or WEBP · max 40 MB</small>
                  </>
                )}
              </label>
              <input
                id="collection-image"
                className="visually-hidden"
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                onChange={onFileChange}
              />
              <div className="collection-badges"><span>◈ {selectedNetwork.label.toUpperCase()}</span><span>ERC-721</span></div>
            </aside>

            <form className="collection-form-panel" onSubmit={deployCollection}>
              <div className="deploy-heading">
                <span className="deploy-heading-icon"><UiIcon name="arrow-up-right" /></span>
                <p className="create-kicker">Collection contract</p>
                <h1>Start with your Collection Contract</h1>
                <p>Every NFT collection lives on its own smart contract. Deploy one to create NFTs and manage royalties.</p>
              </div>

              <div className="form-field">
                <label htmlFor="contract-name">Name</label>
                <input
                  id="contract-name"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Add Contract Name"
                />
                <small>Your contract name is also your collection name.</small>
              </div>

              <div className="form-field compact-field">
                <label htmlFor="token-symbol">Token Symbol</label>
                <input
                  id="token-symbol"
                  required
                  maxLength={12}
                  pattern="[A-Za-z0-9]{1,12}"
                  value={symbol}
                  onChange={(event) => setSymbol(event.target.value.toUpperCase())}
                  placeholder="Add Collection Symbol"
                />
                <small>Use 1–12 letters or numbers. This cannot be changed after deployment.</small>
              </div>

              <div className="form-field">
                <label htmlFor="collection-description">Description <span className="optional-label">Optional</span></label>
                <textarea
                  id="collection-description"
                  rows={3}
                  maxLength={1000}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Tell collectors what makes this collection special"
                />
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label htmlFor="chain">Chain</label>
                  <select
                    id="chain"
                    value={selectedChainId}
                    onChange={(event) => setSelectedChainId(Number(event.target.value))}
                  >
                    {supportedNetworks.map(({ chain, label }) => (
                      <option key={chain.id} value={chain.id}>{label}</option>
                    ))}
                  </select>
                  <small>
                    {selectedChainId === mainnet.id
                      ? 'Mainnet transactions use real ETH and are irreversible.'
                      : selectedChainId === anvil.id
                        ? 'Anvil is local and resets when restarted.'
                        : 'Sepolia uses test ETH with no real-world value.'}
                  </small>
                </div>
                <div className="form-field royalty-field">
                  <label htmlFor="royalty">Creator royalty</label>
                  <div className="input-suffix">
                    <input
                      id="royalty"
                      type="number"
                      min="0"
                      max="10"
                      step="0.5"
                      value={royaltyPercent}
                      onChange={(event) => setRoyaltyPercent(event.target.value)}
                    />
                    <span>%</span>
                  </div>
                  <small>Paid to your wallet on supported sales.</small>
                </div>
              </div>

              <div className="wallet-summary">
                <div>
                  <span className="wallet-summary-icon">◉</span>
                  <span><strong>Wallet</strong><small>{isConnected && address ? shortAddress(address) : 'Connect an EVM wallet to deploy'}</small></span>
                </div>
                {isConnected ? (
                  <span className="wallet-connected">Connected</span>
                ) : (
                  <button
                    type="button"
                    className="small-outline-button"
                    onClick={() => connectors[0] && connect({ connector: connectors[0] })}
                    disabled={!connectors.length || isConnecting}
                  >
                    <UiIcon name="wallet" />
                    {isConnecting ? 'Connecting…' : 'Connect wallet'}
                  </button>
                )}
              </div>

              <div className="contract-type-box">
                <div><strong>Contract type</strong><small>Direct deployment · non-upgradeable</small></div>
                <span>ERC-721</span>
              </div>

              {error && <p className="create-error" role="alert">{error}</p>}
              {status && <p className="create-status" role="status">{status}</p>}

              <div className="deploy-actions">
                <button className="create-outline-button" type="button" onClick={() => setFlow('choose')}><UiIcon name="x" />Cancel</button>
                <button
                  className="create-blue-button deploy-button"
                  type="submit"
                  disabled={isDeploying || isSwitching || !isConnected}
                >
                  {isDeploying ? 'Deploying…' : isSwitching ? 'Switching network…' : `Deploy on ${selectedNetwork.label}`}
                  <UiIcon name="arrow-up-right" />
                </button>
              </div>
              <p className="gas-note">
                Your wallet will ask you to confirm the transaction.
                {selectedChainId === anvil.id
                  ? ' Anvil uses local test ETH.'
                  : selectedChainId === sepolia.id
                    ? ' Sepolia uses test ETH with no real-world value.'
                    : ' Ethereum Mainnet uses real ETH and requires real gas fees.'}
              </p>
            </form>
          </section>
        </>
      )}

      {flow === 'drop' && (
        <section className="create-unavailable">
          <span className="deploy-heading-icon"><UiIcon name="arrow-up-right" /></span>
          <p className="create-kicker">Scheduled mint</p>
          <h1>Drop contracts are coming next</h1>
          <p>This project currently deploys ERC-721 collections. A scheduled drop contract needs separate supply, pricing, mint-window and reveal rules before it can safely go onchain.</p>
          <button className="create-blue-button" onClick={() => setFlow('collection')}>Create a collection instead <UiIcon name="arrow-right" /></button>
        </section>
      )}

      {flow === 'success' && createdAddress && (
        <section className="create-unavailable create-success">
          <span className="success-check"><UiIcon name="check" /></span>
          <p className="create-kicker">Onchain collection deployed</p>
          <h1>{name}</h1>
          <p>Your ERC-721 collection is live on {selectedNetwork.label} and owned by your connected wallet.</p>
          <div className="success-address"><span>Contract address</span><code>{createdAddress}</code></div>
          {transactionHash && <div className="success-address"><span>Transaction</span><code>{shortAddress(transactionHash)}</code></div>}
          <div className="success-actions">
            <button className="create-outline-button" onClick={() => navigator.clipboard.writeText(createdAddress)}><UiIcon name="copy" />Copy address</button>
            <Link className="create-blue-button" href="/collections">View collections <UiIcon name="arrow-up-right" /></Link>
            <button className="create-outline-button" onClick={() => {
              setFlow('collection')
              setCreatedAddress(null)
              setTransactionHash(null)
              setName('')
              setSymbol('')
              setDescription('')
              setImage(null)
            }}><UiIcon name="plus" />Create another</button>
          </div>
        </section>
      )}
    </main>
  )
}

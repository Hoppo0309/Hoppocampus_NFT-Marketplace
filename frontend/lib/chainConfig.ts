import { isAddress, type Address } from 'viem'
import { anvil, mainnet, sepolia } from 'wagmi/chains'

export const supportedNetworks = [
  { chain: anvil, label: 'Anvil Local', detail: 'Local test network' },
  { chain: sepolia, label: 'Sepolia', detail: 'Ethereum testnet' },
  { chain: mainnet, label: 'Ethereum Mainnet', detail: 'Real ETH and gas fees' }
] as const

const addresses: Record<number, { factory?: string; marketplace?: string }> = {
  [anvil.id]: {
    factory: process.env.NEXT_PUBLIC_ANVIL_FACTORY_ADDRESS,
    marketplace: process.env.NEXT_PUBLIC_ANVIL_MARKETPLACE_ADDRESS
  },
  [sepolia.id]: {
    factory: process.env.NEXT_PUBLIC_SEPOLIA_FACTORY_ADDRESS,
    marketplace: process.env.NEXT_PUBLIC_SEPOLIA_MARKETPLACE_ADDRESS
  },
  [mainnet.id]: {
    factory: process.env.NEXT_PUBLIC_MAINNET_FACTORY_ADDRESS,
    marketplace: process.env.NEXT_PUBLIC_MAINNET_MARKETPLACE_ADDRESS
  }
}

function readAddress(value: string | undefined): Address | undefined {
  if (!value || !isAddress(value) || /^0x0{40}$/i.test(value)) return undefined
  return value
}

export function getFactoryAddress(chainId: number): Address | undefined {
  return readAddress(addresses[chainId]?.factory)
}

export function getMarketplaceAddress(chainId: number): Address | undefined {
  return readAddress(addresses[chainId]?.marketplace)
}

export function getNetworkLabel(chainId: number): string {
  return supportedNetworks.find(({ chain }) => chain.id === chainId)?.label ?? `Chain ${chainId}`
}

const configuredDefaultChainId = Number(
  process.env.NEXT_PUBLIC_DEFAULT_CHAIN_ID ?? sepolia.id
)

export const defaultChainId = supportedNetworks.some(
  ({ chain }) => chain.id === configuredDefaultChainId
)
  ? configuredDefaultChainId
  : sepolia.id

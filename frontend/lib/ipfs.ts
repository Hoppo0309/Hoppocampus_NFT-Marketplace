export function getIpfsGatewayUrl() {
  return (process.env.NEXT_PUBLIC_IPFS_GATEWAY_URL ?? 'https://gateway.pinata.cloud/ipfs')
    .replace(/\/+$/, '')
}

export function resolveIpfsUri(uri: string) {
  if (!uri.startsWith('ipfs://')) return uri
  const path = uri.slice('ipfs://'.length).replace(/^ipfs\//, '')
  return `${getIpfsGatewayUrl()}/${path.split('/').map(encodeURIComponent).join('/')}`
}

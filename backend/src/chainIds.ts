export function collectionId(chainId: number, address: string) {
  const normalizedAddress = address.toLowerCase()
  return chainId === 31337 ? normalizedAddress : `${chainId}-${normalizedAddress}`
}

export function nftId(chainId: number, address: string, tokenId: bigint) {
  return `${collectionId(chainId, address)}-${tokenId}`
}

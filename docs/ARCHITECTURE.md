# Hippocampus Architecture

## Contract layer

`HippocampusCollection.sol`
- ERC-721
- URI storage
- ERC-2981 royalties
- creator minting
- collection metadata

`HippocampusMarketplace.sol`
- listings
- purchases
- offers
- auctions
- fees
- royalty settlement
- withdrawal accounting
- payment-token allowlist
- roles
- pause
- EIP-712 domain/hash foundation

## Backend

The backend is intentionally not the source of truth for ownership or settlement.

Blockchain:
- ownership
- approvals
- listing settlement
- payments
- auctions
- royalties

Backend:
- indexed/searchable projection
- APIs
- activity feeds
- collection/NFT discovery

## Frontend

The frontend should:
1. read indexed data for discovery
2. read chain state when freshness matters
3. request wallet signatures/transactions
4. show pending/confirmed/failed states
5. never treat backend data as authoritative for settlement

## Future modules

- signed listing execution
- collection offers
- batch listings
- lazy minting
- ERC-1155
- EIP-2981 edge-case handling
- Permit2 integration
- account abstraction
- multi-chain deployments
- IPFS/Arweave upload service
- creator dashboard
- analytics
- moderation/reporting
- notifications

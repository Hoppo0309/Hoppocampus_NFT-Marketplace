# Hippocampus

A modern NFT marketplace learning project built with:

- Foundry / Solidity
- OpenZeppelin Contracts
- Next.js + React + TypeScript
- wagmi + viem
- Fastify + TypeScript
- PostgreSQL + Prisma
- Anvil for local development

> This repository is a learning-oriented, end-to-end marketplace foundation. It is NOT audited and must not be used with meaningful funds until independently reviewed and audited.

## Architecture

```text
                         Hippocampus
                              |
          +-------------------+-------------------+
          |                   |                   |
       Contracts            Backend            Frontend
          |                   |                   |
       Ethereum           Fastify API        Next.js
          |                   |                   |
       Anvil/              PostgreSQL        wagmi/viem
       Sepolia                ^
          |                   |
          +---- events -------+
```

## Implemented contract features

- ERC-721 creator collection
- ERC-2981 royalty support
- Fixed-price listings
- Native ETH settlement
- ERC-20 settlement
- Marketplace fees
- Offers with native ETH escrow
- Timed auctions with native ETH bids
- Pull-payment withdrawals
- Reentrancy protection
- Pausing
- Role-based administration
- Events for indexing
- EIP-712 domain foundation
- Foundry unit/integration tests

## Backend

- Fastify API
- Prisma/PostgreSQL schema
- Event-indexer worker using viem
- Collection/NFT/listing/sale/activity endpoints
- Health endpoint

## Frontend

- Next.js 16 / React 19
- wagmi 3 / viem 2
- Wallet connection
- Marketplace dashboard
- NFT cards
- API integration
- Contract action foundation

## Project layout

The implementation is evolving toward a modular marketplace architecture:

- `contracts/src/core` - marketplace and collection contracts
- `contracts/src/modules` - listing, offer, auction, royalty and fee domains
- `contracts/src/interfaces` - shared contract events and data types
- `contracts/src/libraries` - reusable Solidity helpers
- `contracts/src/mocks` - test-only token and contract doubles
- `contracts/test` - unit, fuzz, invariant and integration suites
- `backend/src/api` - HTTP routes and API adapters
- `backend/src/indexer` - chain event ingestion and database projections
- `backend/src/services` - metadata and marketplace domain services
- `frontend/app` - Next.js routes for discovery, collections, activity and creation
- `frontend/components` - reusable marketplace, wallet and NFT interfaces
- `packages/sdk` - shared frontend/backend client abstractions

The marketplace is composed from Solidity inheritance modules sharing one storage base; the modules are not separate deployed contracts or delegatecall facets.

## Current dependency baseline

This project targets the current stable ecosystem at creation time. Foundry is installed separately on most platforms; the contracts package includes Windows binaries. OpenZeppelin is pinned through the contracts package manifest rather than tracking the development branch.

Verified current web references:
- Foundry v1.10.1 stable release is listed on the Foundry releases page.
- OpenZeppelin Contracts v5.7.0 is the latest stable release shown by its releases page.
- Next.js 16.4.6 is the current npm latest.
- React 19.3.1 is the current npm latest.
- wagmi 3.7.x and viem 2.58.x are current npm releases.
- Fastify 5.12.x is current npm latest.

## Quick start

### 1. Contracts

Install the included Windows Foundry binaries and OpenZeppelin dependency:

```bash
npm install --prefix contracts --registry=https://registry.npmjs.org
```

Start the local chain in a separate terminal:

```bash
npm run anvil --prefix contracts
```

Anvil runs locally at `http://127.0.0.1:8545` with chain ID `31337`. It prints funded
test accounts and their test-only private keys; use one of those accounts in your wallet.
Never use a real wallet or real funds for local testing.

Install the test helper, then build and test:

```bash
npm run install:test-deps --prefix contracts
npm run build --prefix contracts
npm test --prefix contracts
```

In another terminal, copy the contracts environment template, put an Anvil **test account**
private key in `contracts/.env`, and deploy:

```bash
copy contracts\.env.example contracts\.env
npm run deploy:local --prefix contracts
```

Copy the printed factory and marketplace addresses into `NEXT_PUBLIC_FACTORY_ADDRESS` in
`frontend/.env.local`, and `FACTORY_ADDRESS` / `MARKETPLACE_ADDRESS` in `backend/.env`.
The create page already selects Anvil by default. Keep Anvil running while testing; restarting
it resets the chain and requires redeploying and updating these addresses.

### 2. Backend

```bash
npm install --prefix backend
copy backend\.env.example backend\.env
```

Create a Supabase project, then copy its PostgreSQL connection string from **Dashboard →
Connect** into `DATABASE_URL` in `backend/.env`. Use the **Session pooler** connection on
IPv4-only networks, or the **Direct connection** when your machine can reach the project's
IPv6 endpoint. URL-encode special characters in the database password. Run `db:push` to
create/update the Prisma tables in Supabase. The database URL is backend-only; the frontend
does not need a Supabase key or direct database access. See Supabase's
[connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres).

Set `PINATA_JWT` in `backend/.env` to a Pinata JWT with `org:files:write` permission.
Keep the JWT server-side; never add it to a `NEXT_PUBLIC_*` variable or commit it.
The collection image and JSON metadata are uploaded to Pinata's **public** IPFS network.
See Pinata's [file upload API](https://docs.pinata.cloud/api-reference/endpoint/upload-a-file).

Then generate the Prisma client, create the tables, and start the API:

```bash
npm run db:generate --prefix backend
npm run db:push --prefix backend
npm run dev --prefix backend
```

### 3. Frontend

```bash
npm install --prefix frontend
copy frontend\.env.example frontend\.env.local
npm run dev --prefix frontend
```

Open http://localhost:3000.

After deployment, set `NEXT_PUBLIC_FACTORY_ADDRESS` in `frontend/.env.local`, and set
`FACTORY_ADDRESS` and `MARKETPLACE_ADDRESS` in `backend/.env`. Restart the frontend and
backend after changing their environment files. Run `npm run indexer:watch --prefix backend`
to index collection creation and marketplace events. The create page is currently configured
for Anvil; it records collection metadata as an `ipfs://` URI. Configure
`NEXT_PUBLIC_IPFS_GATEWAY_URL` in `frontend/.env.local` if you use a dedicated Pinata gateway;
the public Pinata gateway is the default.

## Security note

The contracts are intentionally written so that the important security principles can be studied one at a time:

- checks-effects-interactions
- ReentrancyGuard
- pull payments
- authorization
- stale listing checks
- owner/approval checks
- deadline validation
- royalty accounting
- fee accounting
- ERC-20 SafeERC20 usage

Before production deployment, add:
- independent audit
- invariant suite expansion
- fuzz campaigns
- formal verification for critical settlement paths
- multisig administration
- timelock where appropriate
- production monitoring
- rate/MEV strategy
- deployment verification
- real indexer infrastructure
- object storage/IPFS pinning strategy

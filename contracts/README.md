# Hippocampus Contracts

Foundry smart-contract package.

## Contract architecture

```text
src/
  core/       Deployable marketplace and ERC-721 collection; shared marketplace state
  modules/    Listing, offer, auction, fee and royalty responsibilities
  interfaces/ Public marketplace event and data contract
  libraries/  Reusable fee arithmetic
  mocks/      Local test tokens and other contract doubles
test/
  unit/       Isolated component behavior
  fuzz/       Input-boundary and property tests
  invariant/  Stateful system properties
  integration/End-to-end marketplace flows
script/       Foundry deployment scripts
deployments/  Per-network deployment records (do not commit secrets)
```

`HippocampusMarketplace` composes the manager modules through Solidity inheritance. The modules share the single `MarketplaceStorage` base; they are not independent delegatecall facets or separately deployed contracts.

## Install dependencies

```bash
npm install --registry=https://registry.npmjs.org
npm run install:test-deps
```

## Build and test

```bash
npm run build
npm test
```

## Local chain

```bash
npm run anvil
```

Then deploy with the script in `script/`.

## Notes

The current marketplace uses native ETH for offers and auctions and supports native ETH/ERC-20 fixed-price listings. ERC-20 balances are tracked with an explicit `mapping(token => mapping(account => uint256))` and withdrawn through `withdrawToken`.

The EIP-712 listing hash is included as a foundation for signed orders. A production signed-order execution path should be added only after nonce, signature, replay, cancellation, and domain-separation tests are expanded.

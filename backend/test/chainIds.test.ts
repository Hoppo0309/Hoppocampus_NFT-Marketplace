import assert from 'node:assert/strict'
import test from 'node:test'
import { collectionId, nftId } from '../src/chainIds.js'

const address = '0xAbCd000000000000000000000000000000001234'

test('Anvil IDs retain the existing address-based format', () => {
  assert.equal(collectionId(31337, address), address.toLowerCase())
  assert.equal(nftId(31337, address, 7n), `${address.toLowerCase()}-7`)
})

test('the same contract and token are distinct across networks', () => {
  assert.notEqual(collectionId(1, address), collectionId(11155111, address))
  assert.notEqual(nftId(1, address, 7n), nftId(11155111, address, 7n))
})

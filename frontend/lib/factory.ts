export const factoryAbi = [
  {
    type: 'function',
    name: 'createCollection',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'name_', type: 'string' },
      { name: 'symbol_', type: 'string' },
      { name: 'royaltyReceiver', type: 'address' },
      { name: 'royaltyFeeNumerator', type: 'uint96' },
      { name: 'contractMetadataURI', type: 'string' }
    ],
    outputs: [{ name: 'collection', type: 'address' }]
  },
  {
    type: 'event',
    name: 'CollectionCreated',
    anonymous: false,
    inputs: [
      { name: 'creator', type: 'address', indexed: true },
      { name: 'collection', type: 'address', indexed: true },
      { name: 'name', type: 'string', indexed: false },
      { name: 'symbol', type: 'string', indexed: false },
      { name: 'contractURI', type: 'string', indexed: false }
    ]
  }
] as const

import './env.js'
import { createPublicClient, http, parseAbiItem } from 'viem'
import { collectionId, nftId } from './chainIds.js'
import { prisma } from './db.js'

const rpcUrl = process.env.RPC_URL ?? 'http://127.0.0.1:8545'
const marketplace = process.env.MARKETPLACE_ADDRESS as `0x${string}`
const factory = process.env.FACTORY_ADDRESS as `0x${string}`

const client = createPublicClient({ transport: http(rpcUrl) })

const listingCreated = parseAbiItem(
  'event ListingCreated(uint256 indexed listingId,address indexed seller,address indexed nft,uint256 tokenId,address paymentToken,uint256 price,uint64 startTime,uint64 endTime)'
)
const listingCancelled = parseAbiItem(
  'event ListingCancelled(uint256 indexed listingId)'
)
const sold = parseAbiItem(
  'event ItemSold(uint256 indexed listingId,address indexed buyer,uint256 price)'
)
const offerCreated = parseAbiItem(
  'event OfferCreated(uint256 indexed offerId,address indexed bidder,address indexed nft,uint256 tokenId,address paymentToken,uint256 amount,uint64 expiration)'
)
const offerCancelled = parseAbiItem(
  'event OfferCancelled(uint256 indexed offerId)'
)
const offerAccepted = parseAbiItem(
  'event OfferAccepted(uint256 indexed offerId,address indexed seller,uint256 amount)'
)
const auctionCreated = parseAbiItem(
  'event AuctionCreated(uint256 indexed auctionId,address indexed seller,address indexed nft,uint256 tokenId,uint256 reservePrice,uint64 startTime,uint64 endTime)'
)
const auctionBid = parseAbiItem(
  'event AuctionBid(uint256 indexed auctionId,address indexed bidder,uint256 amount)'
)
const auctionSettled = parseAbiItem(
  'event AuctionSettled(uint256 indexed auctionId,address indexed winner,uint256 amount)'
)
const collectionCreated = parseAbiItem(
  'event CollectionCreated(address indexed creator,address indexed collection,string name,string symbol,string contractURI)'
)
const tokenMinted = parseAbiItem(
  'event TokenMinted(address indexed to,uint256 indexed tokenId,string tokenURI)'
)

export async function index() {
  if (!marketplace || marketplace === '0x0000000000000000000000000000000000000000') {
    throw new Error('Set MARKETPLACE_ADDRESS first')
  }
  if (!factory || factory === '0x0000000000000000000000000000000000000000') {
    throw new Error('Set FACTORY_ADDRESS first')
  }

  const latest = await client.getBlockNumber()
  const chainId = Number(await client.getChainId())
  const checkpoint = await prisma.indexerCheckpoint.findUnique({ where: { chainId } })
  const fromBlock = checkpoint
    ? checkpoint.lastBlock + 1n
    : BigInt(process.env.START_BLOCK ?? '0')
  if (fromBlock > latest) return

  const collectionLogs = await client.getLogs({
    address: factory,
    event: collectionCreated,
    fromBlock,
    toBlock: latest
  })

  for (const log of collectionLogs) {
    const args = log.args
    if (!args.collection || !args.creator || !args.name || !args.symbol || !args.contractURI) {
      continue
    }

    const address = args.collection.toLowerCase()
    const id = collectionId(chainId, address)
    await prisma.collection.upsert({
      where: { id },
      update: {
        name: args.name,
        symbol: args.symbol,
        creator: args.creator.toLowerCase(),
        metadata: args.contractURI,
        address
      },
      create: {
        id,
        chainId,
        address,
        name: args.name,
        symbol: args.symbol,
        creator: args.creator.toLowerCase(),
        metadata: args.contractURI
      }
    })
  }

  const collections = await prisma.collection.findMany({
    where: { chainId },
    select: { id: true, address: true }
  })
  const collectionAddresses = collections.map(
    (item) => (item.address ?? item.id) as `0x${string}`
  )
  if (collectionAddresses.length) {
    const mints = await client.getLogs({
      address: collectionAddresses,
      event: tokenMinted,
      fromBlock,
      toBlock: latest
    })

    for (const log of mints) {
      const args = log.args
      if (!args.to || args.tokenId === undefined || !args.tokenURI) continue
      const address = log.address.toLowerCase()
      const collectionKey = collectionId(chainId, address)
      const tokenKey = nftId(chainId, address, args.tokenId)

      await prisma.nFT.upsert({
        where: { id: tokenKey },
        update: {
          owner: args.to.toLowerCase(),
          tokenUri: args.tokenURI
        },
        create: {
          id: tokenKey,
          chainId,
          collectionId: collectionKey,
          tokenId: args.tokenId.toString(),
          owner: args.to.toLowerCase(),
          tokenUri: args.tokenURI
        }
      })

      await prisma.activity.upsert({
        where: {
          chainId_txHash_type: {
            chainId,
            txHash: log.transactionHash,
            type: 'MINT'
          }
        },
        update: {},
        create: {
          id: `${chainId}-${log.transactionHash}-mint`,
          chainId,
          nftId: tokenKey,
          type: 'MINT',
          actor: args.to.toLowerCase(),
          txHash: log.transactionHash,
          blockNumber: log.blockNumber
        }
      })
    }
  }

  const created = await client.getLogs({
    address: marketplace,
    event: listingCreated,
    fromBlock,
    toBlock: latest
  })

  for (const log of created) {
    const args = log.args
    if (
      !args.nft ||
      !args.seller ||
      !args.paymentToken ||
      args.tokenId === undefined ||
      args.listingId === undefined ||
      args.price === undefined ||
      args.startTime === undefined ||
      args.endTime === undefined
    ) continue
    const address = args.nft.toLowerCase()
    const collectionKey = collectionId(chainId, address)
    const tokenKey = nftId(chainId, address, args.tokenId)

    await prisma.collection.upsert({
      where: { id: collectionKey },
      update: {},
      create: { id: collectionKey, chainId, address, name: null, symbol: null }
    })

    await prisma.nFT.upsert({
      where: { id: tokenKey },
      update: {},
      create: {
        id: tokenKey,
        chainId,
        collectionId: collectionKey,
        tokenId: args.tokenId!.toString()
      }
    })

    await prisma.listing.upsert({
      where: { chainId_listingId: { chainId, listingId: args.listingId!.toString() } },
      update: { active: true },
      create: {
        id: `${chainId}-${args.listingId}`,
        chainId,
        listingId: args.listingId!.toString(),
        nftId: tokenKey,
        seller: args.seller!.toLowerCase(),
        paymentToken: args.paymentToken!.toLowerCase(),
        price: args.price!.toString(),
        startTime: BigInt(args.startTime!),
        endTime: BigInt(args.endTime!),
        active: true
      }
    })

    await prisma.activity.upsert({
      where: {
        chainId_txHash_type: {
          chainId,
          txHash: log.transactionHash,
          type: 'LISTING_CREATED'
        }
      },
      update: {},
      create: {
        id: `${chainId}-${log.transactionHash}-listing`,
        chainId,
        nftId: tokenKey,
        type: 'LISTING_CREATED',
        actor: args.seller.toLowerCase(),
        txHash: log.transactionHash,
        blockNumber: log.blockNumber
      }
    })
  }

  const cancelled = await client.getLogs({
    address: marketplace,
    event: listingCancelled,
    fromBlock,
    toBlock: latest
  })

  for (const log of cancelled) {
    if (log.args.listingId === undefined) continue
    await prisma.listing.updateMany({
      where: { chainId, listingId: log.args.listingId.toString() },
      data: { active: false }
    })
  }

  const soldLogs = await client.getLogs({
    address: marketplace,
    event: sold,
    fromBlock,
    toBlock: latest
  })

  for (const log of soldLogs) {
    if (log.args.listingId === undefined || log.args.buyer === undefined || log.args.price === undefined) continue

    const listing = await prisma.listing.findUnique({
      where: { chainId_listingId: { chainId, listingId: log.args.listingId.toString() } },
      include: { nft: true }
    })
    if (!listing) continue

    await prisma.$transaction([
      prisma.listing.update({
        where: { id: listing.id },
        data: { active: false }
      }),
      prisma.nFT.update({
        where: { id: listing.nftId },
        data: { owner: log.args.buyer.toLowerCase() }
      }),
      prisma.sale.upsert({
        where: { chainId_txHash: { chainId, txHash: log.transactionHash } },
        update: {},
        create: {
          id: `${chainId}-${log.transactionHash}`,
          chainId,
          listingId: listing.listingId,
          nftId: listing.nftId,
          buyer: log.args.buyer.toLowerCase(),
          seller: listing.seller,
          paymentToken: listing.paymentToken,
          price: log.args.price.toString(),
          txHash: log.transactionHash,
          blockNumber: log.blockNumber
        }
      }),
      prisma.activity.upsert({
        where: {
          chainId_txHash_type: {
            chainId,
            txHash: log.transactionHash,
            type: 'SALE'
          }
        },
        update: {},
        create: {
          id: `${chainId}-${log.transactionHash}-sale`,
          chainId,
          nftId: listing.nftId,
          type: 'SALE',
          actor: log.args.buyer.toLowerCase(),
          txHash: log.transactionHash,
          blockNumber: log.blockNumber
        }
      })
    ])
  }

  const offerLogs = await client.getLogs({
    address: marketplace,
    event: offerCreated,
    fromBlock,
    toBlock: latest
  })

  for (const log of offerLogs) {
    const args = log.args
    if (
      !args.nft ||
      !args.bidder ||
      !args.paymentToken ||
      args.tokenId === undefined ||
      args.offerId === undefined ||
      args.amount === undefined ||
      args.expiration === undefined
    ) continue

    const address = args.nft.toLowerCase()
    const collectionKey = collectionId(chainId, address)
    const tokenKey = nftId(chainId, address, args.tokenId)
    await prisma.collection.upsert({
      where: { id: collectionKey },
      update: {},
      create: { id: collectionKey, chainId, address, name: null, symbol: null }
    })
    await prisma.nFT.upsert({
      where: { id: tokenKey },
      update: {},
      create: {
        id: tokenKey,
        chainId,
        collectionId: collectionKey,
        tokenId: args.tokenId.toString()
      }
    })
    await prisma.offer.upsert({
      where: { chainId_offerId: { chainId, offerId: args.offerId.toString() } },
      update: { active: true },
      create: {
        id: `${chainId}-${args.offerId}`,
        chainId,
        offerId: args.offerId.toString(),
        nftId: tokenKey,
        bidder: args.bidder.toLowerCase(),
        paymentToken: args.paymentToken.toLowerCase(),
        amount: args.amount.toString(),
        expiration: BigInt(args.expiration),
        active: true
      }
    })
  }

  const cancelledOffers = await client.getLogs({
    address: marketplace,
    event: offerCancelled,
    fromBlock,
    toBlock: latest
  })
  for (const log of cancelledOffers) {
    if (log.args.offerId === undefined) continue
    await prisma.offer.updateMany({
      where: { chainId, offerId: log.args.offerId.toString() },
      data: { active: false }
    })
  }

  const acceptedOffers = await client.getLogs({
    address: marketplace,
    event: offerAccepted,
    fromBlock,
    toBlock: latest
  })
  for (const log of acceptedOffers) {
    if (log.args.offerId === undefined) continue
    await prisma.offer.updateMany({
      where: { chainId, offerId: log.args.offerId.toString() },
      data: { active: false }
    })
  }

  const auctionLogs = await client.getLogs({
    address: marketplace,
    event: auctionCreated,
    fromBlock,
    toBlock: latest
  })

  for (const log of auctionLogs) {
    const args = log.args
    if (
      !args.nft ||
      !args.seller ||
      args.tokenId === undefined ||
      args.auctionId === undefined ||
      args.reservePrice === undefined ||
      args.startTime === undefined ||
      args.endTime === undefined
    ) continue

    const address = args.nft.toLowerCase()
    const collectionKey = collectionId(chainId, address)
    const tokenKey = nftId(chainId, address, args.tokenId)
    await prisma.collection.upsert({
      where: { id: collectionKey },
      update: {},
      create: { id: collectionKey, chainId, address, name: null, symbol: null }
    })
    await prisma.nFT.upsert({
      where: { id: tokenKey },
      update: {},
      create: {
        id: tokenKey,
        chainId,
        collectionId: collectionKey,
        tokenId: args.tokenId.toString()
      }
    })
    await prisma.auction.upsert({
      where: { chainId_auctionId: { chainId, auctionId: args.auctionId.toString() } },
      update: { settled: false },
      create: {
        id: `${chainId}-${args.auctionId}`,
        chainId,
        auctionId: args.auctionId.toString(),
        nftId: tokenKey,
        seller: args.seller.toLowerCase(),
        reservePrice: args.reservePrice.toString(),
        startTime: BigInt(args.startTime),
        endTime: BigInt(args.endTime),
        highestBid: '0',
        settled: false
      }
    })
  }

  const bidLogs = await client.getLogs({
    address: marketplace,
    event: auctionBid,
    fromBlock,
    toBlock: latest
  })
  for (const log of bidLogs) {
    const args = log.args
    if (args.auctionId === undefined || !args.bidder || args.amount === undefined) continue
    await prisma.auction.updateMany({
      where: { chainId, auctionId: args.auctionId.toString() },
      data: {
        highestBidder: args.bidder.toLowerCase(),
        highestBid: args.amount.toString()
      }
    })
  }

  const settledAuctions = await client.getLogs({
    address: marketplace,
    event: auctionSettled,
    fromBlock,
    toBlock: latest
  })
  for (const log of settledAuctions) {
    if (log.args.auctionId === undefined) continue
    await prisma.auction.updateMany({
      where: { chainId, auctionId: log.args.auctionId.toString() },
      data: { settled: true }
    })
  }

  console.log(
    `Indexed ${collectionLogs.length} collections, ${created.length} listings, ${soldLogs.length} sales, ${offerLogs.length} offers, and ${auctionLogs.length} auctions through block ${latest}`
  )
  await prisma.indexerCheckpoint.upsert({
    where: { chainId },
    update: { lastBlock: latest },
    create: { chainId, lastBlock: latest }
  })
}

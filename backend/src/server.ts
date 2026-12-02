import './env.js'
import Fastify from 'fastify'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { prisma } from './db.js'

const port = Number(process.env.PORT ?? 4000)
const app = Fastify({ logger: true, bodyLimit: 54 * 1024 * 1024 })
const storageRoot = join(process.cwd(), 'storage')
const allowedOrigins = (process.env.FRONTEND_URL ?? '*')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

async function uploadToPinata(jwt: string, file: Blob, fileName: string) {
  const form = new FormData()
  form.set('network', 'public')
  form.set('name', fileName)
  form.set('file', file, fileName)

  const response = await fetch('https://uploads.pinata.cloud/v3/files', {
    method: 'POST',
    headers: { authorization: `Bearer ${jwt}` },
    body: form
  })
  if (!response.ok) {
    throw new Error(`Pinata returned HTTP ${response.status}.`)
  }

  const result = await response.json() as { data?: { cid?: string } }
  if (!result.data?.cid) {
    throw new Error('Pinata upload response did not include a CID.')
  }
  return result.data.cid
}

function toBlob(bytes: Buffer, type: string) {
  const buffer = new ArrayBuffer(bytes.length)
  new Uint8Array(buffer).set(bytes)
  return new Blob([buffer], { type })
}

app.addHook('onSend', async (request, reply, payload) => {
  const origin = request.headers.origin
  if (allowedOrigins.includes('*')) {
    reply.header('access-control-allow-origin', '*')
  } else {
    reply.header('vary', 'Origin')
    if (origin && allowedOrigins.includes(origin)) {
      reply.header('access-control-allow-origin', origin)
    }
  }
  reply.header('access-control-allow-methods', 'GET,POST,OPTIONS')
  reply.header('access-control-allow-headers', 'Content-Type,Authorization')
  return payload
})

app.options('*', async () => ({ ok: true }))

app.get('/health', async () => ({ ok: true, service: 'hippocampus-api' }))

app.post('/api/metadata/collections', async (request, reply) => {
  const body = request.body as {
    name?: unknown
    description?: unknown
    imageDataUrl?: unknown
  }
  if (
    typeof body?.name !== 'string' ||
    !body.name.trim() ||
    body.name.length > 100 ||
    typeof body.description !== 'string' ||
    body.description.length > 1000 ||
    typeof body.imageDataUrl !== 'string'
  ) {
    return reply.code(400).send({ error: 'Name, description and collection image are required.' })
  }

  const imageMatch = body.imageDataUrl.match(
    /^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/
  )
  if (!imageMatch) {
    return reply.code(400).send({ error: 'Use a PNG, JPG, GIF or WEBP collection image.' })
  }

  const image = Buffer.from(imageMatch[2], 'base64')
  if (image.length === 0 || image.length > 40 * 1024 * 1024) {
    return reply.code(413).send({ error: 'Collection images must be smaller than 40 MB.' })
  }

  const jwt = process.env.PINATA_JWT?.trim()
  if (!jwt) {
    return reply.code(503).send({ error: 'Pinata is not configured. Set PINATA_JWT on the backend.' })
  }

  const id = randomUUID()
  const extension = imageMatch[1] === 'image/jpeg' ? 'jpg' : imageMatch[1].slice('image/'.length)
  try {
    const imageCid = await uploadToPinata(
      jwt,
      toBlob(image, imageMatch[1]),
      `collection-${id}.${extension}`
    )
    const metadata = Buffer.from(JSON.stringify({
      name: body.name.trim(),
      description: body.description.trim(),
      image: `ipfs://${imageCid}`
    }))
    const metadataCid = await uploadToPinata(
      jwt,
      toBlob(metadata, 'application/json'),
      `collection-${id}.json`
    )

    return reply.code(201).send({
      metadataUri: `ipfs://${metadataCid}`,
      imageUri: `ipfs://${imageCid}`
    })
  } catch (error) {
    request.log.error({ err: error }, 'Pinata collection upload failed')
    return reply.code(502).send({ error: 'Could not upload collection files to Pinata.' })
  }
})

app.get<{ Params: { filename: string } }>('/uploads/:filename', async (request, reply) => {
  if (!/^[0-9a-f-]{36}\.(?:png|jpg|gif|webp)$/.test(request.params.filename)) {
    return reply.code(404).send({ error: 'Image not found.' })
  }
  try {
    const image = await readFile(join(storageRoot, 'uploads', request.params.filename))
    const extension = request.params.filename.split('.').pop()
    const mimeType = extension === 'jpg' ? 'image/jpeg' : `image/${extension}`
    return reply.type(mimeType).header('cache-control', 'public, max-age=31536000, immutable').send(image)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return reply.code(404).send({ error: 'Image not found.' })
    }
    throw error
  }
})

app.get<{ Params: { filename: string } }>('/metadata/:filename', async (request, reply) => {
  if (!/^[0-9a-f-]{36}\.json$/.test(request.params.filename)) {
    return reply.code(404).send({ error: 'Metadata not found.' })
  }
  try {
    const metadata = await readFile(join(storageRoot, 'metadata', request.params.filename))
    return reply.type('application/json').header('cache-control', 'no-store').send(metadata)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return reply.code(404).send({ error: 'Metadata not found.' })
    }
    throw error
  }
})

app.get('/api/collections', async () => {
  return prisma.collection.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100
  })
})

app.get('/api/nfts', async (request, reply) => {
  const query = request.query as { owner?: string; collection?: string; chainId?: string }
  const chainId = query.chainId === undefined ? undefined : Number(query.chainId)
  if (chainId !== undefined && (!Number.isSafeInteger(chainId) || chainId < 0)) {
    return reply.code(400).send({ error: 'chainId must be a non-negative integer.' })
  }

  return prisma.nFT.findMany({
    where: {
      owner: query.owner?.toLowerCase(),
      chainId,
      collection: query.collection
        ? {
            is: {
              OR: [
                { address: query.collection.toLowerCase() },
                { id: query.collection.toLowerCase() }
              ]
            }
          }
        : undefined
    },
    include: { collection: true },
    take: 100,
    orderBy: { createdAt: 'desc' }
  })
})

app.get('/api/listings', async () => {
  const listings = await prisma.listing.findMany({
    where: { active: true },
    include: { nft: { include: { collection: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100
  })
  return listings.map((listing) => ({
    ...listing,
    startTime: listing.startTime.toString(),
    endTime: listing.endTime.toString()
  }))
})

app.get('/api/activity', async () => {
  const activity = await prisma.activity.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100
  })
  return activity.map((item) => ({
    ...item,
    blockNumber: item.blockNumber.toString()
  }))
})

app.get('/api/offers', async () => {
  const offers = await prisma.offer.findMany({
    where: { active: true },
    orderBy: { createdAt: 'desc' },
    take: 100
  })
  return offers.map((offer) => ({
    ...offer,
    expiration: offer.expiration.toString()
  }))
})

app.get('/api/auctions', async () => {
  const auctions = await prisma.auction.findMany({
    where: { settled: false },
    orderBy: { createdAt: 'desc' },
    take: 100
  })
  return auctions.map((auction) => ({
    ...auction,
    startTime: auction.startTime.toString(),
    endTime: auction.endTime.toString()
  }))
})

app.listen({ host: '0.0.0.0', port }).catch(async (err) => {
  app.log.error(err)
  await prisma.$disconnect()
  process.exit(1)
})

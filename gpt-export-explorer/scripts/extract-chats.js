/**
 * Stream-parse export/conversations.json (root-level array) and write:
 * - public/data/chats/MM-YYYY/<slug>.json (one file per conversation)
 * - public/data/manifest.json (totalChats, byMonth, tree for UI)
 * Does not load the full file into memory.
 */

import { createReadStream, existsSync } from 'fs'
import { mkdir, writeFile, access } from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'
import { createRequire } from 'module'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)
const StreamArray = require('stream-json/streamers/StreamArray.js')

const APP_ROOT = path.resolve(__dirname, '..')

async function getExportRoot() {
  const sibling = path.resolve(APP_ROOT, '../export')
  try {
    await access(sibling)
    return sibling
  } catch {
    const inside = path.join(APP_ROOT, 'export')
    await access(inside)
    return inside
  }
}
const DATA_ROOT = path.join(APP_ROOT, 'public', 'data')
const CHATS_ROOT = path.join(DATA_ROOT, 'chats')

function slugify(title) {
  if (!title || typeof title !== 'string') return ''
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
}

function monthKey(createTime) {
  const t = createTime != null ? Number(createTime) * 1000 : Date.now()
  const d = new Date(t)
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  const yyyy = d.getUTCFullYear()
  return `${mm}-${yyyy}`
}

function yearKey(createTime) {
  const t = createTime != null ? Number(createTime) * 1000 : Date.now()
  return String(new Date(t).getUTCFullYear())
}

function filename(conv) {
  const slug = slugify(conv.title)
  const ts = conv.create_time != null ? Math.floor(Number(conv.create_time)) : Date.now() / 1000
  const base = slug ? `${slug}-${ts}` : `chat-${ts}`
  return `${base}.json`
}

/** Extract searchable text from conversation: title + user/assistant message parts only */
function getSearchableText(conv) {
  const parts = []
  if (conv.title && typeof conv.title === 'string') parts.push(conv.title)
  const mapping = conv.mapping || {}
  const roots = Object.entries(mapping).filter(([, n]) => n.parent == null).map(([id]) => id)
  const visited = new Set()
  function walk(id) {
    if (visited.has(id)) return
    visited.add(id)
    const node = mapping[id]
    if (!node || !node.message) {
      ;(node?.children || []).forEach(walk)
      return
    }
    const role = node.message.author?.role
    if (role !== 'user' && role !== 'assistant') {
      ;(node.children || []).forEach(walk)
      return
    }
    const content = node.message.content || {}
    if (Array.isArray(content.parts)) {
      content.parts.filter((p) => typeof p === 'string').forEach((p) => parts.push(p))
    } else if (typeof content.text === 'string') {
      parts.push(content.text)
    }
    ;(node.children || []).forEach(walk)
  }
  roots.forEach(walk)
  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

const manifest = {
  totalChats: 0,
  byMonth: {},
  tree: {}
}
const searchIndex = []

async function ensureDir(dir) {
  await mkdir(dir, { recursive: true })
}

async function run() {
  const exportRoot = await getExportRoot().catch(() => null)
  if (!exportRoot && !process.argv[2]) {
    console.error('Export folder not found. Create export/ (sibling of app or inside gpt-export-explorer/) with conversations.json inside.')
    process.exit(1)
  }
  const defaultInput = exportRoot ? path.join(exportRoot, 'conversations.json') : process.argv[2]
  const inputPath = process.argv[2] || defaultInput
  console.log('Input:', inputPath)
  console.log('Output data root:', DATA_ROOT)

  await ensureDir(CHATS_ROOT)

  let processNext = Promise.resolve()
  const pipeline = createReadStream(inputPath).pipe(StreamArray.withParser())

  pipeline.on('data', ({ value: conv }) => {
    if (!conv || typeof conv !== 'object') return
    processNext = processNext.then(async () => {
      const createTime = conv.create_time
      const month = monthKey(createTime)
      const year = yearKey(createTime)
      const dir = path.join(CHATS_ROOT, month)
      await ensureDir(dir)
      const fname = filename(conv)
      const filePath = path.join(dir, fname)
      const relativePath = `chats/${month}/${fname}`
      await writeFile(filePath, JSON.stringify(conv), 'utf8')

      manifest.totalChats += 1
      manifest.byMonth[month] = (manifest.byMonth[month] || 0) + 1
      if (!manifest.tree[year]) manifest.tree[year] = {}
      if (!manifest.tree[year][month]) manifest.tree[year][month] = []
      manifest.tree[year][month].push({
        id: fname.replace(/\.json$/, ''),
        title: conv.title || 'Untitled',
        create_time: createTime,
        path: relativePath,
        gizmo_id: conv.gizmo_id ?? null
      })
      searchIndex.push({
        path: relativePath,
        title: conv.title || '',
        text: getSearchableText(conv)
      })
    })
  })

  pipeline.on('end', async () => {
    await processNext
    // Sort each month's chats by create_time newest first
    for (const year of Object.keys(manifest.tree)) {
      for (const month of Object.keys(manifest.tree[year])) {
        manifest.tree[year][month].sort((a, b) => (b.create_time || 0) - (a.create_time || 0))
      }
    }
    const manifestPath = path.join(DATA_ROOT, 'manifest.json')
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8')
    const projectsPath = path.join(DATA_ROOT, 'projects.json')
    if (!existsSync(projectsPath)) {
      await writeFile(projectsPath, '[]', 'utf8')
      console.log('Created', projectsPath)
    }
    const searchIndexPath = path.join(DATA_ROOT, 'search-index.json')
    await writeFile(searchIndexPath, JSON.stringify(searchIndex), 'utf8')
    console.log('Search index:', searchIndexPath)
    console.log('Done. Total conversations:', manifest.totalChats)
    console.log('Manifest:', manifestPath)
  })

  pipeline.on('error', (err) => {
    console.error('Stream error:', err)
    process.exit(1)
  })
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})

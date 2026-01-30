/**
 * Copy export files into public/data/files grouped by source:
 * - dalle: export/dalle-generations/
 * - user: export/user-.../
 * - root: export/ (root-level files only, excluding known data files)
 * Writes public/data/files-manifest.json for the UI (counts + file lists).
 */

import { readdir, copyFile, mkdir, access } from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const APP_ROOT = path.resolve(__dirname, '..')
const FILES_ROOT = path.join(APP_ROOT, 'public', 'data', 'files')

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

const ROOT_SKIP = new Set([
  'conversations.json',
  'user.json',
  'chat.html',
  'message_feedback.json',
  'shopping.json',
  'sora.json'
])

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp'])

function isImage(name) {
  return IMAGE_EXT.has(path.extname(name).toLowerCase())
}

async function ensureDir(dir) {
  await mkdir(dir, { recursive: true })
}

async function copyDir(srcDir, destDir, pathPrefix, list) {
  const entries = await readdir(srcDir, { withFileTypes: true })
  for (const e of entries) {
    if (e.isDirectory()) continue
    const src = path.join(srcDir, e.name)
    const dest = path.join(destDir, e.name)
    await copyFile(src, dest)
    list.push({ name: e.name, path: `${pathPrefix}/${e.name}`, isImage: isImage(e.name) })
  }
}

async function run() {
  let EXPORT_ROOT
  try {
    EXPORT_ROOT = await getExportRoot()
  } catch {
    console.error('Export folder not found. Create export/ (sibling of app or inside gpt-export-explorer/) with your unzipped ChatGPT export.')
    process.exit(1)
  }
  console.log('Export root:', EXPORT_ROOT)
  console.log('Files output:', FILES_ROOT)

  const manifest = {
    totalFiles: 0,
    dalle: { count: 0, files: [] },
    user: { count: 0, files: [] },
    root: { count: 0, files: [] }
  }

  await ensureDir(FILES_ROOT)
  const dalleDir = path.join(FILES_ROOT, 'dalle')
  const userDir = path.join(FILES_ROOT, 'user')
  const rootDir = path.join(FILES_ROOT, 'root')
  await ensureDir(dalleDir)
  await ensureDir(userDir)
  await ensureDir(rootDir)

  const topEntries = await readdir(EXPORT_ROOT, { withFileTypes: true })

  for (const e of topEntries) {
    const full = path.join(EXPORT_ROOT, e.name)
    if (e.isFile()) {
      if (ROOT_SKIP.has(e.name)) continue
      const dest = path.join(rootDir, e.name)
      await copyFile(full, dest)
      manifest.root.files.push({
        name: e.name,
        path: `files/root/${e.name}`,
        isImage: isImage(e.name)
      })
      continue
    }
    if (e.isDirectory()) {
      if (e.name === 'dalle-generations') {
        await copyDir(full, dalleDir, 'files/dalle', manifest.dalle.files)
        continue
      }
      if (e.name.startsWith('user-')) {
        const entries = await readdir(full, { withFileTypes: true })
        for (const file of entries) {
          if (!file.isFile()) continue
          const src = path.join(full, file.name)
          const base = file.name
          const dest = path.join(userDir, base)
          await copyFile(src, dest)
          manifest.user.files.push({
            name: file.name,
            path: `files/user/${file.name}`,
            isImage: isImage(file.name)
          })
        }
        continue
      }
    }
  }

  manifest.dalle.count = manifest.dalle.files.length
  manifest.user.count = manifest.user.files.length
  manifest.root.count = manifest.root.files.length
  manifest.totalFiles = manifest.dalle.count + manifest.user.count + manifest.root.count

  const manifestPath = path.join(APP_ROOT, 'public', 'data', 'files-manifest.json')
  await import('fs/promises').then((fs) => fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8'))

  console.log('Done.')
  console.log('Total files:', manifest.totalFiles)
  console.log('  dalle:', manifest.dalle.count)
  console.log('  user:', manifest.user.count)
  console.log('  root:', manifest.root.count)
  console.log('Manifest:', manifestPath)
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})

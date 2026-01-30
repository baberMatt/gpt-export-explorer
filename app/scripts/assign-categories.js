/**
 * Assign categories to each chat using keyword matching (no AI, no external services).
 * Reads public/data/categories.json or creates it from DEFAULT_CATEGORIES.
 * Writes public/data/category-assignments.json (path -> category ids).
 * Run after extract so manifest and chat files exist.
 */

import { readFile, writeFile } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const APP_ROOT = path.resolve(__dirname, '..')
const DATA_ROOT = path.join(APP_ROOT, 'public', 'data')

const DEFAULT_CATEGORIES = [
  { id: 'code', name: 'Code', keywords: ['code', 'function', 'bug', 'react', 'python', 'javascript', 'api', 'debug', 'syntax', 'git', 'branch', 'merge'] },
  { id: 'software', name: 'Software', keywords: ['software', 'app', 'application', 'install', 'update', 'version', 'deployment', 'server', 'database'] },
  { id: 'project-management', name: 'Project Management', keywords: ['deadline', 'sprint', 'backlog', 'roadmap', 'stakeholder', 'meeting', 'agile', 'jira', 'task', 'milestone'] },
  { id: 'discovery', name: 'Discovery', keywords: ['research', 'explore', 'find out', 'compare', 'options', 'alternative', 'recommendation'] },
  { id: 'home-improvement', name: 'Home Improvement', keywords: ['diy', 'paint', 'repair', 'furniture', 'garden', 'lawn', 'plumbing', 'electrical', 'renovation'] },
  { id: 'gaming', name: 'Gaming', keywords: ['game', 'gaming', 'steam', 'console', 'multiplayer', 'quest', 'PvP', 'PvE', 'gameplay', 'RPG', 'MMO', 'FPS', 'loot', 'respawn', 'NPC', 'matchmaking', 'leaderboard', 'DLC', 'esports', 'videogame'] },
  { id: 'history', name: 'History', keywords: ['history', 'historical', 'war', 'century', 'empire', 'ancient', 'medieval', 'revolution'] },
  { id: 'nature', name: 'Nature', keywords: ['nature', 'animal', 'plant', 'species', 'ecosystem', 'wildlife', 'bird', 'fish', 'climate'] },
  { id: 'health', name: 'Health', keywords: ['health', 'exercise', 'diet', 'medicine', 'symptom', 'doctor', 'fitness', 'nutrition', 'sleep'] },
  { id: 'travel', name: 'Travel', keywords: ['travel', 'trip', 'vacation', 'hotel', 'flight', 'destination', 'itinerary'] },
  { id: 'finance', name: 'Finance', keywords: ['budget', 'invest', 'tax', 'expense', 'savings', 'loan', 'mortgage', 'retirement'] },
  { id: 'misc', name: 'Misc', keywords: [] }
]

/** Extract searchable text from conversation: title + user/assistant message parts only (same as extract-chats.js) */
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

const MAX_CATEGORIES_PER_CHAT = 3
/** Only assign a category if its total keyword match count is at least this (reduces false positives). */
const MIN_CATEGORY_SCORE = 15

/** Escape special regex chars in a string for use in RegExp. */
function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Count whole-word occurrences of keyword in text (case-insensitive). */
function countWholeWordMatches(text, keyword) {
  if (!keyword) return 0
  const escaped = escapeRegex(keyword.toLowerCase())
  const re = new RegExp('\\b' + escaped + '\\b', 'gi')
  const m = text.match(re)
  return m ? m.length : 0
}

/** Assign up to MAX_CATEGORIES_PER_CHAT category ids by relevance. Score = sum of keyword match counts per category; only categories with score >= MIN_CATEGORY_SCORE are applied. Misc if none qualify. */
function assignCategories(text, categories) {
  const scores = [] // { id, score }
  for (const cat of categories) {
    if (cat.id === 'misc') continue
    if (!cat.keywords || cat.keywords.length === 0) continue
    let score = 0
    for (const kw of cat.keywords) {
      score += countWholeWordMatches(text, kw)
    }
    if (score >= MIN_CATEGORY_SCORE) scores.push({ id: cat.id, score })
  }
  scores.sort((a, b) => b.score - a.score)
  const result = scores.slice(0, MAX_CATEGORIES_PER_CHAT).map((s) => s.id)
  if (result.length === 0) result.push('misc')
  return result
}

function flattenManifest(manifest) {
  const entries = []
  const tree = manifest.tree || {}
  for (const year of Object.keys(tree)) {
    for (const month of Object.keys(tree[year] || {})) {
      for (const entry of tree[year][month] || []) {
        entries.push(entry)
      }
    }
  }
  return entries
}

async function run() {
  const categoriesPath = path.join(DATA_ROOT, 'categories.json')
  const assignmentsPath = path.join(DATA_ROOT, 'category-assignments.json')
  const manifestPath = path.join(DATA_ROOT, 'manifest.json')

  if (!existsSync(manifestPath)) {
    console.error('manifest.json not found. Run npm run extract first.')
    process.exit(1)
  }

  let categories = DEFAULT_CATEGORIES
  if (existsSync(categoriesPath)) {
    const raw = await readFile(categoriesPath, 'utf8')
    categories = JSON.parse(raw)
    if (!Array.isArray(categories) || categories.length === 0) {
      categories = DEFAULT_CATEGORIES
      await writeFile(categoriesPath, JSON.stringify(categories, null, 2), 'utf8')
      console.log('categories.json was empty; wrote defaults.')
    }
  } else {
    await writeFile(categoriesPath, JSON.stringify(categories, null, 2), 'utf8')
    console.log('Created', categoriesPath)
  }

  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  const entries = flattenManifest(manifest)
  const assignments = {}

  for (const entry of entries) {
    const fullPath = path.join(DATA_ROOT, entry.path)
    if (!existsSync(fullPath)) {
      assignments[entry.path] = ['misc']
      continue
    }
    const conv = JSON.parse(await readFile(fullPath, 'utf8'))
    const text = getSearchableText(conv)
    assignments[entry.path] = assignCategories(text, categories)
  }

  await writeFile(assignmentsPath, JSON.stringify(assignments, null, 2), 'utf8')
  console.log('Wrote', assignmentsPath, '(', Object.keys(assignments).length, 'chats )')
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})

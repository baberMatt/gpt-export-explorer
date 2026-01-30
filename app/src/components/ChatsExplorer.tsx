import { useEffect, useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Filter } from 'lucide-react'
import ChatTree from './ChatTree'
import ChatView from './ChatView'
import type { Manifest, ChatEntry, Project, Category } from '../types'

interface SearchIndexEntry {
  path: string
  title: string
  text: string
}

function filterManifestByPaths(manifest: Manifest, pathSet: Set<string> | null): Manifest {
  if (!pathSet || pathSet.size === 0) return manifest
  const tree: Record<string, Record<string, ChatEntry[]>> = {}
  const byMonth: Record<string, number> = {}
  let totalChats = 0
  for (const year of Object.keys(manifest.tree)) {
    for (const month of Object.keys(manifest.tree[year])) {
      const entries = (manifest.tree[year][month] || []).filter((e) => pathSet.has(e.path))
      if (entries.length === 0) continue
      if (!tree[year]) tree[year] = {}
      tree[year][month] = entries
      byMonth[month] = (byMonth[month] || 0) + entries.length
      totalChats += entries.length
    }
  }
  return { totalChats, byMonth, tree }
}

function filterManifestByProjects(manifest: Manifest, selectedGizmoIds: Set<string>): Manifest {
  if (selectedGizmoIds.size === 0) return manifest
  const tree: Record<string, Record<string, ChatEntry[]>> = {}
  const byMonth: Record<string, number> = {}
  let totalChats = 0
  for (const year of Object.keys(manifest.tree)) {
    for (const month of Object.keys(manifest.tree[year])) {
      const entries = (manifest.tree[year][month] || []).filter(
        (e) => e.gizmo_id != null && selectedGizmoIds.has(e.gizmo_id)
      )
      if (entries.length === 0) continue
      if (!tree[year]) tree[year] = {}
      tree[year][month] = entries
      byMonth[month] = (byMonth[month] || 0) + entries.length
      totalChats += entries.length
    }
  }
  return { totalChats, byMonth, tree }
}

type CategoryFilterMode = 'inclusive' | 'progressive'

function filterManifestByCategories(
  manifest: Manifest,
  assignments: Record<string, string[]>,
  selectedCategoryIds: Set<string>,
  mode: CategoryFilterMode
): Manifest {
  if (selectedCategoryIds.size === 0) return manifest
  const tree: Record<string, Record<string, ChatEntry[]>> = {}
  const byMonth: Record<string, number> = {}
  let totalChats = 0
  const selectedList = [...selectedCategoryIds]
  for (const year of Object.keys(manifest.tree)) {
    for (const month of Object.keys(manifest.tree[year])) {
      const entries = (manifest.tree[year][month] || []).filter((e) => {
        const cats = assignments[e.path]
        if (!cats) return false
        if (mode === 'inclusive') return selectedList.some((c) => cats.includes(c))
        return selectedList.every((c) => cats.includes(c))
      })
      if (entries.length === 0) continue
      if (!tree[year]) tree[year] = {}
      tree[year][month] = entries
      byMonth[month] = (byMonth[month] || 0) + entries.length
      totalChats += entries.length
    }
  }
  return { totalChats, byMonth, tree }
}

function matchSearch(query: string, entry: SearchIndexEntry): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const words = q.split(/\s+/).filter(Boolean)
  const haystack = `${entry.title} ${entry.text}`.toLowerCase()
  return words.every((w) => haystack.includes(w))
}

const SEARCH_DEBOUNCE_MS = 200

export default function ChatsExplorer() {
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [searchIndex, setSearchIndex] = useState<SearchIndexEntry[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [categoryAssignments, setCategoryAssignments] = useState<Record<string, string[]>>({})
  const [error, setError] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const pathFromUrl = searchParams.get('path')
  const [selectedPath, setSelectedPath] = useState<string | null>(pathFromUrl)
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false)
  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(new Set())
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<Set<string>>(new Set())
  const [categoryFilterMode, setCategoryFilterMode] = useState<CategoryFilterMode>('inclusive')
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    Promise.all([
      fetch('/data/manifest.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status}`)))),
      fetch('/data/search-index.json').then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch('/data/projects.json').then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch('/data/categories.json').then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch('/data/category-assignments.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    ])
      .then(([m, idx, p, cats, assignments]) => {
        setManifest(m)
        setSearchIndex(Array.isArray(idx) ? idx : [])
        setProjects(Array.isArray(p) ? p : [])
        setCategories(Array.isArray(cats) ? cats : [])
        setCategoryAssignments(assignments && typeof assignments === 'object' ? assignments : {})
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load manifest'))
  }, [])

  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(t)
  }, [searchInput])

  useEffect(() => {
    setSelectedPath(pathFromUrl)
  }, [pathFromUrl])

  const handleSelect = (path: string) => {
    setSelectedPath(path)
    setSearchParams({ path })
  }

  const toggleProject = (gizmoId: string) => {
    setSelectedProjectIds((prev) => {
      const next = new Set(prev)
      if (next.has(gizmoId)) next.delete(gizmoId)
      else next.add(gizmoId)
      return next
    })
  }

  const toggleCategory = (categoryId: string) => {
    setSelectedCategoryIds((prev) => {
      const next = new Set(prev)
      if (next.has(categoryId)) next.delete(categoryId)
      else next.add(categoryId)
      return next
    })
  }

  const searchPathSet = useMemo(() => {
    if (!searchQuery.trim()) return null
    const set = new Set<string>()
    for (const entry of searchIndex) {
      if (matchSearch(searchQuery, entry)) set.add(entry.path)
    }
    return set
  }, [searchIndex, searchQuery])

  const displayManifest = useMemo(() => {
    if (!manifest) return null
    const byPaths = filterManifestByPaths(manifest, searchPathSet)
    const byProjects = filterManifestByProjects(byPaths, selectedProjectIds)
    return filterManifestByCategories(byProjects, categoryAssignments, selectedCategoryIds, categoryFilterMode)
  }, [manifest, searchPathSet, selectedProjectIds, categoryAssignments, selectedCategoryIds, categoryFilterMode])

  if (error) {
    return (
      <section className="p-8">
        <p className="text-red-400">{error}</p>
      </section>
    )
  }

  if (!manifest) {
    return <section className="p-8">Loading…</section>
  }

  return (
    <div className="flex min-h-[calc(100vh-52px)] relative">
      <aside className="w-[280px] border-r border-neutral-700 overflow-auto shrink-0">
        <div className="p-2 flex items-center justify-between border-b border-neutral-700">
          <h2 className="text-sm font-semibold text-neutral-500">Chats by month</h2>
          <button
            type="button"
            onClick={() => setFilterDrawerOpen((o) => !o)}
            className={`p-1.5 rounded hover:bg-neutral-700 ${filterDrawerOpen ? 'bg-neutral-700 text-sky-400' : 'text-neutral-400'}`}
            title="Filter by project and category"
          >
            <Filter className="w-4 h-4" />
          </button>
        </div>
        <ChatTree manifest={displayManifest!} selectedPath={selectedPath} onSelect={handleSelect} />
      </aside>
      <main className="flex-1 overflow-auto">
        {selectedPath ? (
          <ChatView path={selectedPath} />
        ) : (
          <div className="p-8 text-neutral-500">Select a chat from the left.</div>
        )}
      </main>
      {filterDrawerOpen && (
        <>
          <div
            className="fixed top-0 bottom-0 left-[280px] right-[18rem] z-40 bg-black/40"
            onClick={() => setFilterDrawerOpen(false)}
            aria-hidden
          />
          <aside className="fixed top-0 right-0 bottom-0 w-72 bg-neutral-900 border-l border-neutral-700 z-50 flex flex-col shadow-xl">
            <div className="p-4 border-b border-neutral-700 flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-200">Filter</span>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="text-neutral-400 hover:text-neutral-200 text-sm"
              >
                Close
              </button>
            </div>
            <div className="p-4 flex-1 overflow-auto">
              <div className="mb-4">
                <input
                  type="text"
                  placeholder="Search title and messages…"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-neutral-800 border border-neutral-600 text-neutral-100 placeholder:text-neutral-500 text-sm"
                />
              </div>
              <div className="text-xs font-semibold text-neutral-500 mb-2">Projects</div>
              {projects.length === 0 ? (
                <div className="rounded-lg border border-neutral-600 bg-neutral-800/50 p-3 mb-2">
                  <p className="text-neutral-400 text-sm mb-2">No projects set up.</p>
                  <Link
                    to="/settings/projects"
                    onClick={() => setFilterDrawerOpen(false)}
                    className="text-sky-400 hover:text-sky-300 text-sm font-medium underline"
                  >
                    Set up projects →
                  </Link>
                </div>
              ) : (
              <div className="flex flex-wrap gap-2">
                  {projects.map((p) => {
                    const on = selectedProjectIds.has(p.id)
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleProject(p.id)}
                        className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                          on
                            ? 'bg-sky-600 text-white'
                            : 'bg-neutral-700 text-neutral-300 hover:bg-neutral-600'
                        }`}
                      >
                        {p.name || p.id.slice(0, 12)}
                      </button>
                    )
                  })
                }
              </div>
              )}
              <div className="text-xs font-semibold text-neutral-500 mb-2 mt-4">Categories</div>
              {categories.length === 0 ? (
                <p className="text-neutral-500 text-sm">No categories. Run <code className="bg-neutral-800 px-1 rounded">npm run setup</code> to generate.</p>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setCategoryFilterMode((m) => (m === 'inclusive' ? 'progressive' : 'inclusive'))}
                    className="mb-3 w-full rounded-full bg-neutral-700 px-4 py-2 text-sm font-medium text-neutral-200 hover:bg-neutral-600"
                    title={categoryFilterMode === 'inclusive' ? 'Switch to progressive (chats must have all selected categories)' : 'Switch to inclusive (chats with any selected category)'}
                  >
                    {categoryFilterMode === 'inclusive' ? 'Inclusive' : 'Progressive'}
                  </button>
                  <div className="flex flex-wrap gap-2">
                  {categories.map((c) => {
                    const on = selectedCategoryIds.has(c.id)
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleCategory(c.id)}
                        className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                          on
                            ? 'bg-sky-600 text-white'
                            : 'bg-neutral-700 text-neutral-300 hover:bg-neutral-600'
                        }`}
                      >
                        {c.name}
                      </button>
                    )
                  })}
                  </div>
                </>
              )}
              {(searchQuery.trim() || selectedProjectIds.size > 0 || selectedCategoryIds.size > 0) && (
                <p className="mt-3 text-neutral-500 text-xs">
                  Showing {displayManifest?.totalChats ?? 0} chat{(displayManifest?.totalChats ?? 0) !== 1 ? 's' : ''}.
                </p>
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  )
}

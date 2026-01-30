import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Manifest, ChatEntry, Project } from '../types'

function flattenChats(manifest: Manifest): ChatEntry[] {
  const out: ChatEntry[] = []
  const tree = manifest.tree || {}
  for (const year of Object.keys(tree)) {
    for (const month of Object.keys(tree[year])) {
      out.push(...(tree[year][month] || []))
    }
  }
  return out
}

function uniqueGizmoIds(chats: ChatEntry[]): string[] {
  const ids = new Set<string>()
  for (const c of chats) {
    const g = c.gizmo_id
    if (g != null && g !== '') ids.add(g)
  }
  return Array.from(ids).sort()
}

export default function SettingsProjects() {
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [names, setNames] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([
      fetch('/data/manifest.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('No manifest')))),
      fetch('/data/projects.json').then((r) => (r.ok ? r.json() : []))
    ])
      .then(([m, p]) => {
        setManifest(m)
        const list = Array.isArray(p) ? p as Project[] : []
        const map: Record<string, string> = {}
        for (const proj of list) map[proj.id] = proj.name
        setNames(map)
      })
      .catch(() => setManifest(null))
  }, [])

  const chats = manifest ? flattenChats(manifest) : []
  const gizmoIds = uniqueGizmoIds(chats)

  const handleNameChange = (gizmoId: string, value: string) => {
    setNames((prev) => ({ ...prev, [gizmoId]: value }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const payload: Project[] = gizmoIds.map((id) => ({
        id,
        name: names[id]?.trim() || ''
      }))
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      if (!res.ok) throw new Error(await res.text())
      navigate('/settings')
    } catch (e) {
      console.error(e)
    } finally {
      setSaving(false)
    }
  }

  if (!manifest) {
    return (
      <p className="text-neutral-500 text-sm">
        Load manifest first (run <code className="bg-neutral-800 px-1 rounded">npm run setup</code>).
      </p>
    )
  }

  const chatsByGizmo = (gizmoId: string) =>
    chats.filter((c) => (c.gizmo_id ?? '') === gizmoId).slice(0, 5)

  return (
    <div className="space-y-6">
      <p className="text-neutral-400 text-sm">
        Map each project (gizmo_id) to a readable name. Chats are grouped by project.
      </p>
      <div className="space-y-6">
        {gizmoIds.map((gizmoId) => (
          <div
            key={gizmoId}
            className="rounded-lg border border-neutral-700 bg-neutral-900/50 p-4"
          >
            <div className="flex flex-wrap items-center gap-3 mb-2">
              <label className="text-neutral-400 text-sm shrink-0">Project name</label>
              <input
                type="text"
                value={names[gizmoId] ?? ''}
                onChange={(e) => handleNameChange(gizmoId, e.target.value)}
                placeholder="e.g. HPP"
                className="flex-1 min-w-[120px] px-3 py-1.5 rounded bg-neutral-800 border border-neutral-600 text-neutral-100 placeholder:text-neutral-500 text-sm"
              />
              <span className="text-neutral-500 text-xs font-mono shrink-0" title={gizmoId}>
                {gizmoId.slice(0, 20)}…
              </span>
            </div>
            <div className="text-[11px] text-neutral-500 mb-1.5">Project ID (gizmo_id, read-only)</div>
            <div className="font-mono text-xs text-neutral-500 break-all mb-3">{gizmoId}</div>
            <div className="text-[11px] text-neutral-500 mb-1">Sample chats (up to 5)</div>
            <ul className="list-none p-0 m-0 text-sm text-neutral-400">
              {chatsByGizmo(gizmoId).length === 0 ? (
                <li>No chats</li>
              ) : (
                chatsByGizmo(gizmoId).map((c) => (
                  <li key={c.path} className="truncate" title={c.title}>
                    {c.title || 'Untitled'}
                  </li>
                ))
              )}
            </ul>
          </div>
        ))}
      </div>
      {gizmoIds.length === 0 ? (
        <p className="text-neutral-500 text-sm">
          No project IDs (gizmo_id) found in your chats. Re-run <code className="bg-neutral-800 px-1 rounded">npm run extract</code> to include gizmo_id in the manifest.
        </p>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded bg-sky-600 text-white text-sm font-medium hover:bg-sky-500 disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="px-4 py-2 rounded bg-neutral-700 text-neutral-200 text-sm hover:bg-neutral-600"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}

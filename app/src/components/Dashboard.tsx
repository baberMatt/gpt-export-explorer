import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import type { Manifest, FilesManifest } from '../types'

export default function Dashboard() {
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [filesManifest, setFilesManifest] = useState<FilesManifest | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      fetch('/data/manifest.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status}`)))),
      fetch('/data/files-manifest.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
    ])
      .then(([m, f]) => {
        setManifest(m)
        setFilesManifest(f)
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load manifest'))
  }, [])

  if (error) {
    return (
      <section className="p-8 max-w-3xl">
        <p className="text-red-400">Could not load data: {error}</p>
        <p className="text-neutral-500 mt-2">
          Run <code className="bg-neutral-800 px-1.5 py-0.5 rounded">npm run extract</code> from the app directory (with <code className="bg-neutral-800 px-1.5 py-0.5 rounded">export/conversations.json</code> available).
        </p>
      </section>
    )
  }

  if (!manifest) {
    return <section className="p-8">Loading…</section>
  }

  const fileCount = filesManifest?.totalFiles ?? 0

  return (
    <section className="p-8 max-w-3xl">
      <div className="grid grid-cols-2 gap-4 max-w-md">
        <Link
          to="/chats"
          className="flex items-center justify-between gap-3 rounded-lg border border-neutral-700 bg-neutral-800/50 p-4 text-left hover:bg-neutral-800 hover:border-neutral-600 transition-colors"
        >
          <div>
            <div className="text-sm font-medium text-neutral-400">Chats</div>
            <div className="text-2xl font-semibold text-neutral-100">{manifest.totalChats}</div>
          </div>
          <ChevronRight className="w-5 h-5 text-neutral-500 shrink-0" />
        </Link>
        <Link
          to="/files"
          className="flex items-center justify-between gap-3 rounded-lg border border-neutral-700 bg-neutral-800/50 p-4 text-left hover:bg-neutral-800 hover:border-neutral-600 transition-colors"
        >
          <div>
            <div className="text-sm font-medium text-neutral-400">Files</div>
            <div className="text-2xl font-semibold text-neutral-100">{fileCount}</div>
          </div>
          <ChevronRight className="w-5 h-5 text-neutral-500 shrink-0" />
        </Link>
      </div>
    </section>
  )
}

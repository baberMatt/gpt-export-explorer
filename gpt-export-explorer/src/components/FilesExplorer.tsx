import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { FilesManifest, FileEntry } from '../types'

type GroupKey = 'dalle' | 'user' | 'root'

const GROUP_LABELS: Record<GroupKey, string> = {
  dalle: 'Dalle',
  user: 'User',
  root: 'Root'
}

function FileThumbnail({ entry }: { entry: FileEntry }) {
  const src = `/data/${entry.path}`
  if (entry.isImage) {
    return (
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        className="block rounded-lg overflow-hidden border border-neutral-700 bg-neutral-800/50 hover:border-neutral-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
      >
        <img
          src={src}
          alt={entry.name}
          className="w-full aspect-square object-cover"
          loading="lazy"
        />
        <div className="p-1.5 text-[11px] text-neutral-400 truncate" title={entry.name}>
          {entry.name}
        </div>
      </a>
    )
  }
  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      className="flex flex-col items-center justify-center rounded-lg border border-neutral-700 bg-neutral-800/50 h-full min-h-[100px] p-2 hover:border-neutral-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
    >
      <span className="text-2xl text-neutral-500">📄</span>
      <span className="text-[11px] text-neutral-400 truncate w-full text-center mt-1" title={entry.name}>
        {entry.name}
      </span>
    </a>
  )
}

export default function FilesExplorer() {
  const [manifest, setManifest] = useState<FilesManifest | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const groupFromUrl = (searchParams.get('group') as GroupKey) || 'dalle'
  const [group, setGroup] = useState<GroupKey>(groupFromUrl)

  useEffect(() => {
    fetch('/data/files-manifest.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status}`))))
      .then(setManifest)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load files manifest'))
  }, [])

  useEffect(() => {
    setGroup(groupFromUrl)
  }, [groupFromUrl])

  const setGroupAndUrl = (g: GroupKey) => {
    setGroup(g)
    setSearchParams({ group: g })
  }

  if (error) {
    return (
      <section className="p-8">
        <p className="text-red-400">{error}</p>
        <p className="text-neutral-500 mt-2">
          Run <code className="bg-neutral-800 px-1.5 py-0.5 rounded">npm run setup-files</code> from the app directory.
        </p>
      </section>
    )
  }

  if (!manifest) {
    return <section className="p-8">Loading…</section>
  }

  const files = manifest[group]?.files ?? []
  const count = manifest[group]?.count ?? 0

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <h1 className="text-xl font-semibold mb-4 text-neutral-100">Files</h1>
      <nav className="flex items-center gap-2 mb-6">
        {(['dalle', 'user', 'root'] as const).map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGroupAndUrl(g)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              group === g
                ? 'bg-neutral-600 text-white'
                : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700 hover:text-neutral-200'
            }`}
          >
            {GROUP_LABELS[g]} ({manifest[g].count})
          </button>
        ))}
      </nav>
      <p className="text-neutral-500 text-sm mb-4">
        {count} file{count !== 1 ? 's' : ''} in {GROUP_LABELS[group]}
      </p>
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
        {files.map((entry) => (
          <FileThumbnail key={entry.path} entry={entry} />
        ))}
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import type { Project } from '../types'

export default function Settings() {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const location = useLocation()
  const isProjects = location.pathname === '/settings/projects'

  useEffect(() => {
    fetch('/data/projects.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setProjects(Array.isArray(data) ? data : []))
      .catch(() => setProjects([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-xl font-semibold mb-4 text-neutral-100">Settings</h1>
      <nav className="flex gap-2 mb-6 border-b border-neutral-700 pb-2">
        <Link
          to="/settings"
          className={`px-3 py-1.5 rounded text-sm ${!isProjects ? 'bg-neutral-600 text-white' : 'text-neutral-400 hover:text-neutral-200'}`}
        >
          Overview
        </Link>
        <Link
          to="/settings/projects"
          className={`px-3 py-1.5 rounded text-sm ${isProjects ? 'bg-neutral-600 text-white' : 'text-neutral-400 hover:text-neutral-200'}`}
        >
          Projects
        </Link>
      </nav>
      {isProjects ? (
        <Outlet context={{ projects, setProjects }} />
      ) : (
        <div className="space-y-4">
          <section>
            <h2 className="text-sm font-semibold text-neutral-400 mb-2">Projects</h2>
            {loading ? (
              <p className="text-neutral-500 text-sm">Loading…</p>
            ) : projects.length === 0 ? (
              <p className="text-neutral-500 text-sm">No projects set up.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {projects.map((p) => (
                  <Link
                    key={p.id}
                    to="/settings/projects"
                    className="inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium bg-neutral-700 text-neutral-200 hover:bg-neutral-600 no-underline"
                  >
                    {p.name || p.id}
                  </Link>
                ))}
              </div>
            )}
            <p className="mt-2">
              <Link
                to="/settings/projects"
                className="text-sky-300 underline text-sm"
              >
                {projects.length === 0 ? 'Set up projects' : 'Set up / edit'}
              </Link>
            </p>
          </section>
        </div>
      )}
    </div>
  )
}

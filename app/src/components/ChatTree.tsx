import { useState } from 'react'
import type { Manifest, ChatEntry } from '../types'

const MONTH_NAMES: Record<string, string> = {
  '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr', '05': 'May', '06': 'Jun',
  '07': 'Jul', '08': 'Aug', '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec'
}

function monthLabel(mmYyyy: string) {
  const [mm, yyyy] = mmYyyy.split('-')
  return `${MONTH_NAMES[mm] || mm} ${yyyy}`
}

interface ChatTreeProps {
  manifest: Manifest
  selectedPath: string | null
  onSelect: (path: string) => void
}

export default function ChatTree({ manifest, selectedPath, onSelect }: ChatTreeProps) {
  const [openYears, setOpenYears] = useState<Set<string>>(new Set())
  const [openMonths, setOpenMonths] = useState<Set<string>>(new Set())

  const years = Object.keys(manifest.tree).sort((a, b) => Number(b) - Number(a))

  const toggleYear = (y: string) => {
    setOpenYears((prev) => {
      const next = new Set(prev)
      if (next.has(y)) next.delete(y)
      else next.add(y)
      return next
    })
  }

  const toggleMonth = (key: string) => {
    setOpenMonths((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <nav className="p-3">
      <ul className="list-none p-0 m-0">
        {years.map((year) => {
          const months = Object.keys(manifest.tree[year]).sort((a, b) => b.localeCompare(a))
          const yearCount = months.reduce((n, m) => n + (manifest.tree[year][m]?.length ?? 0), 0)
          const yearOpen = openYears.has(year)
          return (
            <li key={year} className="mb-1">
              <button
                type="button"
                onClick={() => toggleYear(year)}
                className="w-full text-left bg-transparent border-none text-neutral-100 cursor-pointer py-1 text-sm font-semibold flex items-center gap-1.5"
              >
                <span className={yearOpen ? 'opacity-100' : 'opacity-60'}>{yearOpen ? '▼' : '▶'}</span>
                {year}
                <span className="text-neutral-500 font-normal text-xs">({yearCount})</span>
              </button>
              {yearOpen && (
                <ul className="list-none pl-4 mt-1 m-0">
                  {months.map((month) => {
                    const entries: ChatEntry[] = manifest.tree[year][month] || []
                    const key = `${year}-${month}`
                    const monthOpen = openMonths.has(key)
                    return (
                      <li key={month} className="mb-1">
                        <button
                          type="button"
                          onClick={() => toggleMonth(key)}
                          className="w-full text-left bg-transparent border-none text-neutral-400 cursor-pointer py-0.5 text-[13px] flex items-center gap-1.5"
                        >
                          <span className={monthOpen ? 'opacity-100' : 'opacity-60'}>{monthOpen ? '▼' : '▶'}</span>
                          {monthLabel(month)}
                          <span className="text-neutral-500 text-[11px]">({entries.length})</span>
                        </button>
                        {monthOpen && (
                          <ul className="list-none pl-4 mt-0.5 m-0">
                            {entries.map((entry) => {
                              const isSelected = selectedPath === entry.path
                              return (
                                <li key={entry.path}>
                                  <button
                                    type="button"
                                    onClick={() => onSelect(entry.path)}
                                    className={`w-full text-left py-1.5 px-2 text-[13px] rounded cursor-pointer truncate ${
                                      isSelected ? 'bg-neutral-600 text-white' : 'bg-transparent border-none text-neutral-400 hover:bg-neutral-800'
                                    }`}
                                    title={entry.title}
                                  >
                                    {entry.title || 'Untitled'}
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

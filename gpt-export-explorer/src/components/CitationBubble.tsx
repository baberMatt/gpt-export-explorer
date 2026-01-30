import { useState, useRef, useEffect } from 'react'
import type { ContentRefItem } from '../types'

interface CitationBubbleProps {
  items: ContentRefItem[]
  index: number
}

function getDomain(url: string | undefined): string {
  if (!url) return ''
  try {
    const u = new URL(url)
    return u.hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export default function CitationBubble({ items, index }: CitationBubbleProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [open])

  const primary = items[0]
  const domain = getDomain(primary?.url) || primary?.attribution || 'Source'

  return (
    <span ref={ref} className="relative inline-block align-baseline">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded text-[11px] font-medium bg-neutral-600 text-neutral-200 hover:bg-neutral-500 border border-neutral-500 cursor-pointer no-underline"
        title={primary?.title || domain}
      >
        {index + 1}
      </button>
      {open && items.length > 0 && (
        <div
          className="absolute z-50 left-0 top-full mt-1 w-72 max-w-[90vw] rounded-lg border border-neutral-600 bg-neutral-800 shadow-xl p-3 text-left"
          onMouseLeave={() => setOpen(false)}
        >
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {items.map((item, i) => (
              <a
                key={i}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block no-underline text-inherit hover:bg-neutral-700 rounded p-2 -m-2"
              >
                <div className="text-xs font-medium text-sky-300 truncate" title={item.title}>
                  {item.title || getDomain(item.url) || 'Link'}
                </div>
                {item.snippet && (
                  <div className="text-xs text-neutral-400 mt-0.5 line-clamp-2">{item.snippet}</div>
                )}
                <div className="text-[11px] text-neutral-500 mt-0.5">{getDomain(item.url) || item.attribution}</div>
              </a>
            ))}
          </div>
        </div>
      )}
    </span>
  )
}

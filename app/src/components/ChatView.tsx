import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { X, Plus } from 'lucide-react'
import type { Conversation, MappingNode, MessagePayload, ContentReference, Project, Category } from '../types'
import CitationBubble from './CitationBubble'

interface ChatViewProps {
  path: string
}

function getRootIds(mapping: Record<string, MappingNode>): string[] {
  const roots: string[] = []
  for (const [id, node] of Object.entries(mapping)) {
    if (node.parent == null) roots.push(id)
  }
  return roots
}

function orderedMessages(mapping: Record<string, MappingNode>): MappingNode[] {
  const result: MappingNode[] = []
  const visited = new Set<string>()
  const roots = getRootIds(mapping)
  function walk(id: string) {
    if (visited.has(id)) return
    visited.add(id)
    const node = mapping[id]
    if (!node) return
    result.push(node)
    for (const childId of node.children || []) walk(childId)
  }
  for (const id of roots) walk(id)
  return result
}

function getText(parts: unknown[] | undefined): string {
  if (!parts || !Array.isArray(parts)) return ''
  return parts.filter((p): p is string => typeof p === 'string').join('').trim()
}

function getMessageDisplay(msg: MessagePayload): { label: string; body: string; isMarkdown: boolean } {
  const role = msg.author?.role ?? 'unknown'
  const meta = (msg.metadata || {}) as Record<string, unknown>
  const content = msg.content as { content_type?: string; parts?: unknown[]; text?: string } | undefined
  const contentType = content?.content_type
  const partsText = getText(content?.parts as unknown[] | undefined)

  if (role === 'assistant' && contentType === 'code' && content?.text) {
    return { label: 'Tool call', body: content.text, isMarkdown: false }
  }
  if (role === 'assistant' && !partsText && !content?.text) {
    if (meta.message_type === 'next') {
      return { label: 'assistant', body: '_Calling tool…_', isMarkdown: true }
    }
    return { label: 'assistant', body: '(empty)', isMarkdown: false }
  }
  if (role === 'tool') {
    const name = (msg.author as { name?: string })?.name || 'tool'
    const searchQueries = meta.search_model_queries as { queries?: string[] } | undefined
    const searchGroups = meta.search_result_groups as unknown[] | undefined
    if (searchQueries?.queries?.length) {
      const q = searchQueries.queries.slice(0, 2).join('", "')
      return { label: name, body: `Search: "${q}"${searchQueries.queries.length > 2 ? '…' : ''}`, isMarkdown: false }
    }
    if (searchGroups?.length) {
      const total = (searchGroups as { entries?: unknown[] }[]).reduce((n, g) => n + (g.entries?.length ?? 0), 0)
      return { label: name, body: `Search results (${total} items)`, isMarkdown: false }
    }
    if (partsText) return { label: name, body: partsText, isMarkdown: false }
    return { label: name, body: '_Tool result (no text)_', isMarkdown: true }
  }
  const body = partsText || '(empty)'
  return { label: role, body, isMarkdown: role === 'assistant' || role === 'user' }
}

function isActionMessage(msg: MessagePayload): boolean {
  const role = msg.author?.role
  const content = msg.content as { content_type?: string; parts?: unknown[]; text?: string } | undefined
  const meta = (msg.metadata || {}) as Record<string, unknown>
  if (role === 'tool') return true
  if (role === 'assistant' && content?.content_type === 'code') return true
  if (role === 'assistant' && !getText(content?.parts as unknown[] | undefined) && !content?.text && meta.message_type === 'next') return true
  return false
}

type Segment = { type: 'text'; value: string } | { type: 'citation'; ref: ContentReference; refIndex: number }

function buildSegments(body: string, contentRefs: ContentReference[] | undefined): Segment[] {
  if (!contentRefs?.length) return [{ type: 'text', value: body }]
  const sorted = [...contentRefs].sort((a, b) => a.start_idx - b.start_idx)
  const out: Segment[] = []
  let last = 0
  sorted.forEach((ref, refIndex) => {
    if (ref.start_idx > last) {
      out.push({ type: 'text', value: body.slice(last, ref.start_idx) })
    }
    out.push({ type: 'citation', ref, refIndex })
    last = ref.end_idx
  })
  if (last < body.length) out.push({ type: 'text', value: body.slice(last) })
  return out
}

function MessageBubble({
  msg,
  display,
}: {
  msg: MessagePayload
  display: ReturnType<typeof getMessageDisplay>
}) {
  const role = msg.author?.role ?? 'unknown'
  const { label, body, isMarkdown } = display
  const isUser = role === 'user'
  const isSystem = role === 'system'
  const isTool = role === 'tool'
  const contentRefs = (msg.metadata?.content_references as ContentReference[] | undefined) || []
  const segments = buildSegments(body, contentRefs.length ? contentRefs : undefined)

  const bubbleClass = isUser
    ? 'bg-blue-900/80 text-neutral-100'
    : isTool
      ? 'bg-emerald-950/60 text-neutral-200 border border-emerald-800/50'
      : isSystem
        ? 'bg-neutral-800 text-neutral-500'
        : 'bg-neutral-800 text-neutral-100'

  return (
    <div
      className={`max-w-[85%] rounded-lg px-4 py-3 text-[15px] leading-relaxed break-words ${isUser ? 'self-end' : 'self-start'} ${bubbleClass}`}
    >
      <div className="text-xs text-neutral-400 mb-1">{label}</div>
      {isMarkdown && body !== '(empty)' ? (
        <div className="chat-markdown text-sm leading-6 space-y-1 [&_p]:my-0.5 [&_ul]:my-1 [&_ol]:my-1 [&_pre]:my-2 [&_pre]:p-3 [&_pre]:rounded-md [&_pre]:bg-black/30 [&_pre]:overflow-x-auto [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:bg-white/10 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_strong]:font-semibold [&_a]:text-sky-300 [&_a:hover]:underline flex flex-wrap items-baseline gap-x-1 gap-y-1">
          {segments.map((seg, i) =>
            seg.type === 'text' ? (
              <span key={i} className="[&>p]:inline [&>p]:my-0 [&>ul]:my-1 [&>ol]:my-1">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{seg.value}</ReactMarkdown>
              </span>
            ) : (
              <span key={i} className="inline-block align-baseline ml-0.5">
                <CitationBubble items={seg.ref.items || []} index={seg.refIndex} />
              </span>
            )
          )}
        </div>
      ) : (
        <span className="whitespace-pre-wrap">{body}</span>
      )}
    </div>
  )
}

function ActionGroupCollapsible({ messages, getDisplay }: { messages: MessagePayload[]; getDisplay: (m: MessagePayload) => ReturnType<typeof getMessageDisplay> }) {
  const [open, setOpen] = useState(false)
  const n = messages.length

  return (
    <div className="self-start w-full max-w-[85%] rounded-lg border border-neutral-600 bg-neutral-800/80 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-4 py-2 text-left text-sm text-neutral-400 hover:bg-neutral-700/50 cursor-pointer"
      >
        <span>{open ? '▼' : '▶'}</span>
        <span>{n} action{n !== 1 ? 's' : ''} taken</span>
      </button>
      {open && (
        <div className="border-t border-neutral-600 flex flex-col gap-1.5 p-2">
          {messages.map((msg, i) => {
            const display = getDisplay(msg)
            return (
              <div
                key={msg.id || i}
                className="rounded px-3 py-1.5 text-xs bg-neutral-900/80 text-neutral-300 border border-neutral-700"
              >
                <span className="text-neutral-500 mr-2">{display.label}</span>
                <span className="whitespace-pre-wrap break-all">{display.body}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function ChatView({ path: relativePath }: ChatViewProps) {
  const [conv, setConv] = useState<Conversation | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [categoryAssignments, setCategoryAssignments] = useState<Record<string, string[]>>({})
  const [error, setError] = useState<string | null>(null)
  const [showToolsActions, setShowToolsActions] = useState(true)
  const [addPopoverOpen, setAddPopoverOpen] = useState(false)
  const addPopoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setConv(null)
    setError(null)
    fetch(`/data/${relativePath}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status}`))))
      .then(setConv)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load chat'))
  }, [relativePath])

  useEffect(() => {
    Promise.all([
      fetch('/data/projects.json').then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch('/data/categories.json').then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch('/data/category-assignments.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    ]).then(([p, c, a]) => {
      setProjects(Array.isArray(p) ? p : [])
      setCategories(Array.isArray(c) ? c : [])
      setCategoryAssignments(a && typeof a === 'object' ? a : {})
    })
  }, [])

  useEffect(() => {
    if (!addPopoverOpen) return
    const close = (e: MouseEvent) => {
      if (addPopoverRef.current?.contains(e.target as Node)) return
      setAddPopoverOpen(false)
    }
    document.addEventListener('click', close, true)
    return () => document.removeEventListener('click', close, true)
  }, [addPopoverOpen])

  if (error) {
    return (
      <div className="p-8">
        <p className="text-red-400">{error}</p>
      </div>
    )
  }

  if (!conv) {
    return <div className="p-8">Loading…</div>
  }

  const nodes = orderedMessages(conv.mapping || {})
  const allMessages = nodes
    .map((n) => n.message)
    .filter((m): m is MessagePayload => m != null && typeof m === 'object')
    .filter((m) => !(m.metadata as Record<string, unknown>)?.is_visually_hidden_from_conversation)

  const visibleMessages = showToolsActions ? allMessages : allMessages.filter((m) => !isActionMessage(m))

  type Group = { type: 'chat'; msg: MessagePayload } | { type: 'actions'; messages: MessagePayload[] }
  const groups: Group[] = []
  let i = 0
  while (i < visibleMessages.length) {
    const msg = visibleMessages[i]
    if (isActionMessage(msg)) {
      const batch: MessagePayload[] = []
      while (i < visibleMessages.length && isActionMessage(visibleMessages[i])) {
        batch.push(visibleMessages[i])
        i++
      }
      groups.push({ type: 'actions', messages: batch })
    } else {
      groups.push({ type: 'chat', msg })
      i++
    }
  }

  const project = conv.gizmo_id ? projects.find((p) => p.id === conv.gizmo_id) : null
  const categoryIds = categoryAssignments[relativePath] ?? []
  const categoryNames = categoryIds.map((id) => categories.find((c) => c.id === id)?.name ?? id)
  const categoriesNotOnChat = categories.filter((c) => c.id !== 'misc' && !categoryIds.includes(c.id))

  const patchPathCategories = (categories: string[]) => {
    fetch('/api/category-assignments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: relativePath, categories })
    })
      .then((r) => r.json())
      .then(() => {
        setCategoryAssignments((prev) => ({ ...prev, [relativePath]: categories }))
      })
      .catch(() => {})
  }

  const removeCategory = (categoryId: string) => {
    const next = categoryIds.filter((id) => id !== categoryId)
    patchPathCategories(next)
  }

  const addCategory = (categoryId: string) => {
    setAddPopoverOpen(false)
    const next = [...categoryIds, categoryId]
    patchPathCategories(next)
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-2 flex-wrap">
        <h1 className="text-xl font-semibold text-neutral-100">{conv.title || 'Untitled'}</h1>
        <label className="flex items-center gap-2 cursor-pointer text-sm text-neutral-400">
          <input
            type="checkbox"
            checked={showToolsActions}
            onChange={(e) => setShowToolsActions(e.target.checked)}
            className="rounded border-neutral-600 bg-neutral-800 text-sky-500 focus:ring-sky-500"
          />
          Show tool calls &amp; actions
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {project && (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-sky-600/20 text-sky-300 border border-sky-500/30">
            {project.name || project.id.slice(0, 12)}
          </span>
        )}
        {categoryIds.map((id, i) => (
          <span
            key={id}
            className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full text-sm font-medium bg-neutral-700 text-neutral-300"
          >
            {categories.find((c) => c.id === id)?.name ?? id}
            <button
              type="button"
              onClick={() => removeCategory(id)}
              className="p-0.5 rounded-full hover:bg-neutral-600 text-neutral-400 hover:text-neutral-200"
              aria-label={`Remove ${categories.find((c) => c.id === id)?.name ?? id}`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
        ))}
        <div className="relative" ref={addPopoverRef}>
          <button
            type="button"
            onClick={() => setAddPopoverOpen((o) => !o)}
            className="flex items-center justify-center w-8 h-8 rounded-full border border-neutral-600 bg-neutral-800 text-neutral-400 hover:bg-neutral-700 hover:text-neutral-200"
            aria-label="Add category"
          >
            <Plus className="w-4 h-4" />
          </button>
          {addPopoverOpen && categoriesNotOnChat.length > 0 && (
            <div className="absolute left-0 top-full mt-1 z-50 min-w-[160px] rounded-lg border border-neutral-600 bg-neutral-800 py-1 shadow-xl">
              {categoriesNotOnChat.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => addCategory(c.id)}
                  className="w-full px-3 py-2 text-left text-sm text-neutral-200 hover:bg-neutral-700"
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
          {addPopoverOpen && categoriesNotOnChat.length === 0 && (
            <div className="absolute left-0 top-full mt-1 z-50 min-w-[160px] rounded-lg border border-neutral-600 bg-neutral-800 px-3 py-2 text-sm text-neutral-500 shadow-xl">
              All categories added
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {groups.map((group, gi) => {
          if (group.type === 'chat') {
            const display = getMessageDisplay(group.msg)
            return (
              <MessageBubble
                key={group.msg.id ?? gi}
                msg={group.msg}
                display={display}
              />
            )
          }
          return (
            <ActionGroupCollapsible
              key={`actions-${gi}`}
              messages={group.messages}
              getDisplay={getMessageDisplay}
            />
          )
        })}
      </div>
    </div>
  )
}

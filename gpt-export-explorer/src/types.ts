/** Manifest written by extract script; used by Dashboard and ChatTree */
export interface Manifest {
  totalChats: number
  byMonth: Record<string, number>
  /** tree[year][month] = list of chat entries (newest first) */
  tree: Record<string, Record<string, ChatEntry[]>>
}

export interface ChatEntry {
  id: string
  title: string
  create_time: number
  path: string
  /** gizmo_id from ChatGPT (project/custom GPT); null for default chats */
  gizmo_id?: string | null
}

/** User-defined project name for a gizmo_id; stored in public/data/projects.json */
export interface Project {
  id: string
  name: string
}

/** Category definition; stored in public/data/categories.json. category-assignments.json is Record<path, string[]> (path → category ids). */
export interface Category {
  id: string
  name: string
  keywords?: string[]
}

/** Full conversation object (one file per chat) */
export interface Conversation {
  title?: string
  create_time: number
  update_time?: number
  mapping: Record<string, MappingNode>
  /** gizmo_id from ChatGPT (project/custom GPT); null for default chats */
  gizmo_id?: string | null
}

export interface MappingNode {
  id: string
  message: MessagePayload | null
  parent: string | null
  children: string[]
}

export interface MessagePayload {
  id: string
  author: { role: 'user' | 'assistant' | 'system' | 'tool'; name?: string | null; metadata?: unknown }
  content: {
    content_type: string
    parts?: unknown[]
    /** For content_type "code" (tool call), the call text e.g. search("...") */
    text?: string
  }
  create_time?: number | null
  update_time?: number | null
  status?: string
  metadata?: Record<string, unknown>
}

/** Citation ref from message.metadata.content_references (for popover) */
export interface ContentRefItem {
  title?: string
  url?: string
  snippet?: string
  attribution?: string
}

export interface ContentReference {
  matched_text: string
  start_idx: number
  end_idx: number
  items?: ContentRefItem[]
}

/** Written by setup-files script; used by Dashboard and Files view */
export interface FilesManifest {
  totalFiles: number
  dalle: { count: number; files: FileEntry[] }
  user: { count: number; files: FileEntry[] }
  root: { count: number; files: FileEntry[] }
}

export interface FileEntry {
  name: string
  path: string
  isImage: boolean
}

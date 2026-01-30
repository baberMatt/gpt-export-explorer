import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

const PROJECTS_PATH = path.resolve(__dirname, 'public/data/projects.json')
const CATEGORY_ASSIGNMENTS_PATH = path.resolve(__dirname, 'public/data/category-assignments.json')

export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
    {
      name: 'api-projects',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (req.url !== '/api/projects' || !req.method) return next()
          if (req.method === 'GET') {
            try {
              const { readFile } = await import('fs/promises')
              const data = await readFile(PROJECTS_PATH, 'utf8')
              res.setHeader('Content-Type', 'application/json')
              res.end(data)
            } catch (e) {
              res.statusCode = 200
              res.setHeader('Content-Type', 'application/json')
              res.end('[]')
            }
            return
          }
          if (req.method === 'POST') {
            const chunks: Buffer[] = []
            req.on('data', (chunk: Buffer) => chunks.push(chunk))
            req.on('end', async () => {
              const body = Buffer.concat(chunks).toString('utf8')
              try {
                const { writeFile, mkdir } = await import('fs/promises')
                await mkdir(path.dirname(PROJECTS_PATH), { recursive: true })
                await writeFile(PROJECTS_PATH, body, 'utf8')
                res.statusCode = 200
                res.setHeader('Content-Type', 'application/json')
                res.end(body)
              } catch (e) {
                res.statusCode = 500
                res.setHeader('Content-Type', 'application/json')
                res.end(JSON.stringify({ error: String(e) }))
              }
            })
            return
          }
          next()
        })
      }
    },
    {
      name: 'api-category-assignments',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const url = req.url?.split('?')[0]
          if (url !== '/api/category-assignments' || !req.method) return next()
          if (req.method === 'GET') {
            try {
              const { readFile } = await import('fs/promises')
              const data = await readFile(CATEGORY_ASSIGNMENTS_PATH, 'utf8')
              res.setHeader('Content-Type', 'application/json')
              res.end(data)
            } catch (e) {
              res.statusCode = 200
              res.setHeader('Content-Type', 'application/json')
              res.end('{}')
            }
            return
          }
          if (req.method === 'PATCH') {
            const chunks: Buffer[] = []
            req.on('data', (chunk: Buffer) => chunks.push(chunk))
            req.on('end', async () => {
              const body = Buffer.concat(chunks).toString('utf8')
              try {
                const { readFile, writeFile, mkdir } = await import('fs/promises')
                const payload = JSON.parse(body) as { path: string; categories: string[] }
                if (typeof payload.path !== 'string' || !Array.isArray(payload.categories)) {
                  res.statusCode = 400
                  res.setHeader('Content-Type', 'application/json')
                  res.end(JSON.stringify({ error: 'path (string) and categories (array) required' }))
                  return
                }
                let assignments: Record<string, string[]> = {}
                try {
                  const data = await readFile(CATEGORY_ASSIGNMENTS_PATH, 'utf8')
                  assignments = JSON.parse(data)
                } catch {
                  // file missing or invalid
                }
                if (payload.categories.length === 0) {
                  delete assignments[payload.path]
                } else {
                  assignments[payload.path] = payload.categories
                }
                await mkdir(path.dirname(CATEGORY_ASSIGNMENTS_PATH), { recursive: true })
                await writeFile(CATEGORY_ASSIGNMENTS_PATH, JSON.stringify(assignments, null, 2), 'utf8')
                res.statusCode = 200
                res.setHeader('Content-Type', 'application/json')
                res.end(JSON.stringify(assignments[payload.path] ?? []))
              } catch (e) {
                res.statusCode = 500
                res.setHeader('Content-Type', 'application/json')
                res.end(JSON.stringify({ error: String(e) }))
              }
            })
            return
          }
          next()
        })
      }
    }
  ],
})

import { Hono } from 'hono'

import { privateJson } from '../auth'
import { id, now } from '../db'
import type { AppContext } from '../env'

export const books = new Hono<AppContext>()

async function deleteFolderRecursive(db: D1Database, files: R2Bucket | undefined, owner: string, folderId: string) {
  // delete files in this folder
  const fileRows = await db.prepare(`SELECT id, r2_key FROM book_files WHERE owner_sub = ? AND folder_id = ?`).bind(owner, folderId).all<{ id: string; r2_key: string }>()
  for (const f of fileRows.results) {
    if (files) try { await files.delete(f.r2_key) } catch { /* ignore */ }
    await db.prepare(`DELETE FROM book_files WHERE id = ? AND owner_sub = ?`).bind(f.id, owner).run()
  }
  // child folders
  const childFolders = await db.prepare(`SELECT id FROM book_folders WHERE owner_sub = ? AND parent_id = ?`).bind(owner, folderId).all<{ id: string }>()
  for (const cf of childFolders.results) {
    await deleteFolderRecursive(db, files, owner, cf.id)
  }
  await db.prepare(`DELETE FROM book_folders WHERE id = ? AND owner_sub = ?`).bind(folderId, owner).run()
}

books.get('/folders', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const parent = c.req.query('parent') || null
  const rows = await db
    .prepare(`SELECT id, name, parent_id, created_at FROM book_folders WHERE owner_sub = ? AND ${parent ? 'parent_id = ?' : 'parent_id IS NULL'} ORDER BY name ASC`)
    .bind(...(parent ? [owner, parent] : [owner]))
    .all<{ id: string; name: string; parent_id: string | null; created_at: number }>()
  return privateJson(c, { items: rows.results })
})

books.post('/folders', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const body = await c.req.json<{ name?: string; parentId?: string | null }>()
  const name = (body?.name ?? '').trim()
  if (!name) return c.json({ error: 'Name required.' }, 400)
  const parentId = body?.parentId ?? null
  if (parentId) {
    const parent = await db.prepare(`SELECT id FROM book_folders WHERE owner_sub = ? AND id = ?`).bind(owner, parentId).first()
    if (!parent) return c.json({ error: 'Parent not found.' }, 404)
  }
  const folderId = id()
  await db.prepare(`INSERT INTO book_folders (id, owner_sub, name, parent_id, created_at) VALUES (?, ?, ?, ?, ?)`).bind(folderId, owner, name, parentId, now()).run()
  return privateJson(c, { id: folderId }, 201)
})

books.delete('/folders/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const folderId = c.req.param('id')
  const row = await db.prepare(`SELECT id FROM book_folders WHERE owner_sub = ? AND id = ?`).bind(owner, folderId).first()
  if (!row) return c.json({ error: 'Not found.' }, 404)
  await deleteFolderRecursive(db, c.env.FILES, owner, folderId)
  return privateJson(c, { ok: true })
})

books.get('/files', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const folder = c.req.query('folder') || null
  const rows = await db
    .prepare(`SELECT id, folder_id, name, mime, size, created_at FROM book_files WHERE owner_sub = ? AND ${folder ? 'folder_id = ?' : 'folder_id IS NULL'} ORDER BY name ASC`)
    .bind(...(folder ? [owner, folder] : [owner]))
    .all<{ id: string; folder_id: string | null; name: string; mime: string | null; size: number; created_at: number }>()
  return privateJson(c, { items: rows.results })
})

books.post('/files', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const files = c.env.FILES
  if (!files) return c.json({ error: 'files_missing', message: 'No file storage attached. Add R2 storage named FILES and redeploy.' }, 503)
  const form = await c.req.formData()
  const file = form.get('file')
  if (!(file instanceof File)) return c.json({ error: 'Missing file.' }, 400)
  const folderId = (form.get('folderId') as string | null) || null
  if (folderId) {
    const folder = await db.prepare(`SELECT id FROM book_folders WHERE owner_sub = ? AND id = ?`).bind(owner, folderId).first()
    if (!folder) return c.json({ error: 'Folder not found.' }, 404)
  }
  const fileId = id()
  const r2Key = `books/${owner}/${fileId}`
  const buf = await file.arrayBuffer()
  await files.put(r2Key, buf, { httpMetadata: { contentType: file.type || 'application/pdf' } })
  await db.prepare(`INSERT INTO book_files (id, owner_sub, folder_id, name, mime, size, r2_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind(fileId, owner, folderId, file.name, file.type || 'application/pdf', file.size, r2Key, now()).run()
  return privateJson(c, { id: fileId }, 201)
})

books.get('/files/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const fileId = c.req.param('id')
  const row = await db.prepare(`SELECT r2_key, name, mime FROM book_files WHERE owner_sub = ? AND id = ?`).bind(owner, fileId).first<{ r2_key: string; name: string; mime: string | null }>()
  if (!row) return c.json({ error: 'Not found.' }, 404)
  const files = c.env.FILES
  if (!files) return c.json({ error: 'files_missing' }, 503)
  const obj = await files.get(row.r2_key)
  if (!obj) return c.json({ error: 'Not found.' }, 404)
  c.header('Content-Type', row.mime || 'application/pdf')
  c.header('Content-Disposition', `inline; filename="${row.name.replace(/"/g, '')}"`)
  return c.body(obj.body)
})

books.delete('/files/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const fileId = c.req.param('id')
  const row = await db.prepare(`SELECT r2_key FROM book_files WHERE owner_sub = ? AND id = ?`).bind(owner, fileId).first<{ r2_key: string }>()
  if (!row) return c.json({ error: 'Not found.' }, 404)
  if (c.env.FILES) try { await c.env.FILES.delete(row.r2_key) } catch { /* ignore */ }
  await db.prepare(`DELETE FROM book_files WHERE id = ? AND owner_sub = ?`).bind(fileId, owner).run()
  return privateJson(c, { ok: true })
})
// Native Zotero adapter — talks to Zotero 7's local HTTP API directly (no pyzotero, no MCP).
import { clampInt, fetchWithTimeout, makeRegister } from './shared.mjs'

const DEFAULT_BASE = 'http://127.0.0.1:23119/api'

export function normalizeBaseUrl(value) {
  return String(value || DEFAULT_BASE).replace(/\/+$/, '')
}

export function resolveZoteroOptions(deps = {}) {
  const env = process.env
  const baseUrl = deps.baseUrl || env.ZOTERO_BASE_URL || DEFAULT_BASE
  const writeEnabled = deps.writeEnabled ?? String(env.ZOTERO_WRITE || '').toLowerCase() === 'true'
  return { baseUrl: normalizeBaseUrl(baseUrl), writeEnabled }
}

export function buildApiUrl(baseUrl, path, params = {}) {
  const base = normalizeBaseUrl(baseUrl)
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') qs.set(key, String(value))
  }
  const query = qs.toString()
  return base + path + (query ? '?' + query : '')
}

export function buildSearchUrl(baseUrl, { q, tag, collection, limit = 25, start = 0 } = {}) {
  const path = collection
    ? `/users/0/collections/${encodeURIComponent(String(collection))}/items`
    : '/users/0/items'
  const params = { format: 'json', limit: clampInt(limit, 1, 100, 25) }
  if (start) params.start = clampInt(start, 0, 1_000_000_000, 0)
  if (q) params.q = String(q)
  if (tag) params.tag = String(tag)
  return buildApiUrl(baseUrl, path, params)
}

export function mapItem(item) {
  if (!item || typeof item !== 'object') return null
  const data = item.data || item
  const creators = Array.isArray(data.creators)
    ? data.creators.map((c) => (c.name ? String(c.name) : [c.firstName, c.lastName].filter(Boolean).join(' '))).filter(Boolean)
    : []
  const tags = Array.isArray(data.tags) ? data.tags.map((t) => String(t.tag)) : []
  return {
    key: item.key || data.key || null,
    version: item.version ?? data.version ?? null,
    itemType: data.itemType || null,
    title: data.title || null,
    creators,
    date: data.date || null,
    doi: data.DOI || null,
    url: data.url || null,
    abstractNote: data.abstractNote || null,
    tags,
  }
}

async function getJson(url, doFetch) {
  const res = await fetchWithTimeout(url, { fetchImpl: doFetch })
  if (!res.ok) throw new Error(`Zotero HTTP ${res.status} for ${url}`)
  return res.json()
}

export function applyZotero(ctx, defineTool, deps = {}) {
  const register = makeRegister(ctx, defineTool)
  const opts = resolveZoteroOptions(deps)
  const doFetch = deps.fetch || globalThis.fetch

  register('zotero_ping', 'Check that the local Zotero API is reachable (native HTTP, no pyzotero).', {}, async () => {
    try {
      const url = buildApiUrl(opts.baseUrl, '/users/0/items', { format: 'json', limit: 1 })
      const res = await fetchWithTimeout(url, { fetchImpl: doFetch, timeoutMs: 5000 })
      return { ok: res.ok, reachable: res.ok, status: res.status, baseUrl: opts.baseUrl, writeEnabled: opts.writeEnabled }
    } catch (error) {
      return { ok: false, reachable: false, baseUrl: opts.baseUrl, error: String(error && error.message ? error.message : error) }
    }
  })

  register('zotero_collections', 'List Zotero collections (folders) via the local API.', { limit: { type: 'number' } }, async (args) => {
    const url = buildApiUrl(opts.baseUrl, '/users/0/collections', { format: 'json', limit: clampInt(args.limit, 1, 100, 100) })
    const list = await getJson(url, doFetch)
    return { collections: (list || []).map((c) => ({ key: c.key || (c.data && c.data.key), name: (c.data && c.data.name) || c.name, parentCollection: (c.data && c.data.parentCollection) || null })) }
  })

  register('zotero_search', 'Search Zotero items (query / tag / collection) via the local API.', {
    q: { type: 'string' },
    tag: { type: 'string' },
    collection: { type: 'string' },
    limit: { type: 'number' },
    start: { type: 'number' },
  }, async (args) => {
    const url = buildSearchUrl(opts.baseUrl, args)
    const list = await getJson(url, doFetch)
    return { count: (list || []).length, items: (list || []).map(mapItem).filter(Boolean) }
  })

  register('zotero_item', 'Read a single Zotero item by key.', { key: { type: 'string', required: true } }, async (args) => {
    const url = buildApiUrl(opts.baseUrl, '/users/0/items/' + encodeURIComponent(String(args.key)), { format: 'json' })
    const item = await getJson(url, doFetch)
    return { item: mapItem(item) }
  })

  register('zotero_children', 'List child notes/attachments of an item (metadata only).', { key: { type: 'string', required: true } }, async (args) => {
    const url = buildApiUrl(opts.baseUrl, `/users/0/items/${encodeURIComponent(String(args.key))}/children`, { format: 'json', limit: 100 })
    const list = await getJson(url, doFetch)
    return { children: (list || []).map((it) => ({ key: it.key || (it.data && it.data.key), itemType: it.data && it.data.itemType, title: (it.data && it.data.title) || null })) }
  })

  register('zotero_export', 'Export citations (bibtex / json / csljson) for item keys via the local API.', {
    keys: { type: 'array', items: { type: 'string' }, required: true },
    format: { type: 'string' },
  }, async (args) => {
    const fmt = String(args.format || 'bibtex').toLowerCase()
    if (!['bibtex', 'json', 'csljson'].includes(fmt)) throw new Error('format must be bibtex, json or csljson')
    const itemKey = (args.keys || []).map((k) => String(k)).join(',')
    if (!itemKey) throw new Error('keys must be a non-empty array')
    const url = buildApiUrl(opts.baseUrl, '/users/0/items', { itemKey, format: fmt })
    const res = await fetchWithTimeout(url, { fetchImpl: doFetch })
    if (!res.ok) throw new Error('Zotero HTTP ' + res.status)
    return { format: fmt, count: args.keys.length, data: await res.text() }
  })
}

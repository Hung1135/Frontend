/** Small PostgREST adapter for the JSON-style paths used by this app. */
export function createSupabaseRestFetch(baseUrl: string, apiKey: string) {
  return async function supabaseRestFetch(path: string, options: RequestInit = {}): Promise<Response> {
    if (!baseUrl || !apiKey) throw new Error('Thiếu cấu hình Supabase URL hoặc API key.')

    const [resourcePath, query = ''] = path.split('?', 2)
    const segments = resourcePath.split('/').filter(Boolean).map(decodeURIComponent)
    const table = segments[0]
    if (!table) throw new Error('Đường dẫn bảng Supabase không hợp lệ.')
    const id = segments[1]
    const params = new URLSearchParams()

    for (const [key, value] of new URLSearchParams(query)) {
      if (key === '_where') {
        const where = JSON.parse(value) as Record<string, unknown>
        for (const [column, condition] of Object.entries(where)) {
          if (condition && typeof condition === 'object' && 'eq' in condition) {
            params.set(column, `eq.${String(condition.eq)}`)
          } else if (condition && typeof condition === 'object' && 'in' in condition) {
            const values = (condition.in as unknown[]).map((item) => `"${String(item).replaceAll('"', '\\"')}"`).join(',')
            params.set(column, `in.(${values})`)
          }
        }
      } else if (key === '_sort') {
        params.set('order', `${value}.asc`)
      } else {
        params.set(key, `eq.${value}`)
      }
    }
    if (id !== undefined) params.set('id', `eq.${id}`)

    const method = (options.method || 'GET').toUpperCase()
    let body = options.body
    if (method === 'POST' && typeof body === 'string') {
      const row: unknown = JSON.parse(body)
      if (row && typeof row === 'object' && !Array.isArray(row) && !('id' in row)) {
        body = JSON.stringify({ ...row, id: globalThis.crypto.randomUUID() })
      }
    }
    const headers = new Headers(options.headers)
    headers.set('apikey', apiKey)
    headers.set('Authorization', `Bearer ${apiKey}`)
    if (method === 'POST' || method === 'PATCH') headers.set('Prefer', 'return=representation')

    const url = `${baseUrl.replace(/\/$/, '')}/rest/v1/${encodeURIComponent(table)}${params.size ? `?${params}` : ''}`
    const response = await fetch(url, { ...options, method, headers, body })
    if (!response.ok || method === 'DELETE') return response

    const payload: unknown = await response.json()
    const single = id !== undefined || (method === 'POST' && !query)
    const normalized = single && Array.isArray(payload) ? payload[0] : payload
    return new Response(normalized === undefined ? null : JSON.stringify(normalized), {
      status: normalized === undefined ? 204 : response.status,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}

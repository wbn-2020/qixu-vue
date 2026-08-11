export interface ApiEnvelope<T> {
  code: string
  message: string
  data: T
  traceId?: string
}

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly traceId?: string

  constructor(status: number, code: string, message: string, traceId?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.traceId = traceId
  }
}

type QueryValue = string | number | boolean | null | undefined

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  query?: Record<string, QueryValue>
  idempotent?: boolean
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(`${API_BASE}${path}`, window.location.origin)

  Object.entries(options.query ?? {}).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') {
      url.searchParams.set(key, String(value))
    }
  })

  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  if (options.idempotent) {
    headers.set('Idempotency-Key', crypto.randomUUID())
  }

  let response: Response
  try {
    response = await fetch(url, {
      ...options,
      headers,
      body:
        options.body === undefined
          ? undefined
          : options.body instanceof FormData
            ? options.body
            : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError(0, 'QIXU_NETWORK_ERROR', '无法连接本地服务，请确认后端是否可用')
  }

  const traceId = response.headers.get('X-Trace-Id') ?? undefined
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null

  if (!response.ok || !payload || payload.code !== 'OK') {
    throw new ApiError(
      response.status,
      payload?.code ?? 'QIXU_INVALID_RESPONSE',
      payload?.message ?? '服务返回了无法识别的结果',
      payload?.traceId ?? traceId,
    )
  }

  return payload.data
}

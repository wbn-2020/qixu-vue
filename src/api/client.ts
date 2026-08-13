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
let csrfToken: string | undefined
let csrfRequest: {
  revision: number
  promise: Promise<string>
} | undefined
let unauthorizedHandler: (() => void) | undefined
let sessionRevision = 0

export function isAbortError(caught: unknown): caught is Error {
  return (
    caught instanceof Error &&
    caught.name === 'AbortError'
  )
}

function abortError(signal: AbortSignal): Error {
  return isAbortError(signal.reason)
    ? signal.reason
    : new DOMException('The operation was aborted.', 'AbortError')
}

function waitForAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(abortError(signal))

  return new Promise<T>((resolve, reject) => {
    const handleAbort = () => {
      signal.removeEventListener('abort', handleAbort)
      reject(abortError(signal))
    }

    signal.addEventListener('abort', handleAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', handleAbort)
        resolve(value)
      },
      (caught) => {
        signal.removeEventListener('abort', handleAbort)
        reject(caught)
      },
    )
  })
}

function sessionChangedError() {
  return new ApiError(0, 'QIXU_SESSION_CHANGED', '会话已更新，请重试请求')
}

async function fetchCsrfToken(
  requestRevision: number,
  signal?: AbortSignal,
): Promise<string> {
  if (requestRevision !== sessionRevision) throw sessionChangedError()
  if (csrfToken) return csrfToken

  let requestState = csrfRequest
  if (!requestState || requestState.revision !== requestRevision) {
    let request: Promise<string>
    request = fetch(`${API_BASE}/auth/csrf`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as ApiEnvelope<{
          token: string
        }> | null
        if (!response.ok || !payload?.data?.token) {
          throw new ApiError(
            response.status,
            payload?.code ?? 'QIXU_CSRF_UNAVAILABLE',
            payload?.message ?? '安全令牌获取失败',
            payload?.traceId,
          )
        }
        if (requestRevision !== sessionRevision) throw sessionChangedError()
        csrfToken = payload.data.token
        return payload.data.token
      })
      .finally(() => {
        if (
          csrfRequest?.revision === requestRevision &&
          csrfRequest.promise === request
        ) {
          csrfRequest = undefined
        }
      })
    requestState = { revision: requestRevision, promise: request }
    csrfRequest = requestState
  }
  return waitForAbort(requestState.promise, signal)
}

export function clearSessionTokens() {
  sessionRevision += 1
  csrfToken = undefined
  csrfRequest = undefined
}

export function registerUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = undefined
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(`${API_BASE}${path}`, window.location.origin)
  const requestRevision = sessionRevision

  Object.entries(options.query ?? {}).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') {
      url.searchParams.set(key, String(value))
    }
  })

  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  const method = (options.method ?? 'GET').toUpperCase()
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const token = await fetchCsrfToken(
      requestRevision,
      options.signal ?? undefined,
    )
    if (requestRevision !== sessionRevision) throw sessionChangedError()
    headers.set('X-XSRF-TOKEN', token)
  }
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
      credentials: 'include',
      headers,
      body:
        options.body === undefined
          ? undefined
          : options.body instanceof FormData
            ? options.body
            : JSON.stringify(options.body),
    })
  } catch (caught) {
    if (options.signal?.aborted) throw abortError(options.signal)
    if (isAbortError(caught)) throw caught
    throw new ApiError(0, 'QIXU_NETWORK_ERROR', '无法连接本地服务，请确认后端是否可用')
  }

  const traceId = response.headers.get('X-Trace-Id') ?? undefined
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null

  if (!response.ok || !payload || payload.code !== 'OK') {
    if (response.status === 401 && requestRevision === sessionRevision) {
      clearSessionTokens()
      unauthorizedHandler?.()
    }
    throw new ApiError(
      response.status,
      payload?.code ?? 'QIXU_INVALID_RESPONSE',
      payload?.message ?? '服务返回了无法识别的结果',
      payload?.traceId ?? traceId,
    )
  }

  if (requestRevision !== sessionRevision) throw sessionChangedError()

  if (path === '/auth/login') {
    sessionRevision += 1
    csrfToken = undefined
    csrfRequest = undefined
  }

  return payload.data
}

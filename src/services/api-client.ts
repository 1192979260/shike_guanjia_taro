import Taro from '@tarojs/taro'
import { randomUUID } from './uuid'
import type { ApiErrorShape } from '@/models'
import { clearSession, getString, storageKeys } from '@/utils/storage'

export const API_MODE = String(process.env.TARO_APP_API_MODE || 'http')
export const API_BASE_URL = String(process.env.TARO_APP_API_BASE_URL || '').replace(/\/$/, '')
export const CLOUDBASE_ENV = String(process.env.TARO_APP_CLOUDBASE_ENV || '')
export const CLOUDBASE_SERVICE = String(process.env.TARO_APP_CLOUDBASE_SERVICE || '')

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

type RequestOptions<T = unknown> = {
  data?: Record<string, unknown>
  query?: Record<string, unknown>
  responseType?: 'text'
  /** Optional runtime validator for high-value API responses. It closes the gap
   *  where TypeScript's `as T` would otherwise hide backend contract drift. */
  validate?: (value: unknown) => T
  /** When true, the request is retried once on transient (5xx / network) errors.
   *  Safe reads default to true; mutations default to false (caller opts in). */
  retryOnTransient?: boolean
}

type RequestResponse<T> = {
  statusCode: number
  data: T
}

export class ApiError extends Error {
  code: string
  fields?: unknown[]
  status?: number

  constructor(error: ApiErrorShape, status?: number) {
    const detail = Array.isArray(error.fields)
      ? error.fields
          .map((item) => {
            if (!item || typeof item !== 'object') return undefined
            const message = (item as { message?: unknown }).message
            return typeof message === 'string' ? message : undefined
          })
          .filter(Boolean)
          .join('；')
      : ''
    super(detail ? `${error.message}：${detail}` : error.message)
    this.name = 'ApiError'
    this.code = error.code
    this.fields = error.fields
    this.status = status
  }
}

/** Global 401 handler. Registered by auth-store so the client doesn't import
 *  the store directly (avoids a circular dependency). */
let unauthorizedHandler: (() => void) | undefined
export const registerUnauthorizedHandler = (handler: () => void): void => {
  unauthorizedHandler = handler
}

export const cleanPayload = <T extends Record<string, unknown> | undefined>(value: T): T => {
  if (!value) return value
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== null && item !== undefined)
  ) as T
}

const urlFor = (path: string): string => {
  if (/^https?:\/\//.test(path)) return path
  if (!API_BASE_URL) {
    throw new ApiError({ code: 'API_BASE_URL_MISSING', message: '未配置正式环境接口域名，请联系管理员' })
  }
  return `${API_BASE_URL}/${path.replace(/^\//, '')}`
}

export const setAuthToken = (token?: string): void => {
  if (token) {
    Taro.setStorageSync(storageKeys.authToken, token)
  } else {
    Taro.removeStorageSync(storageKeys.authToken)
  }
}

const authHeader = (): Record<string, string> => {
  const token = getString(storageKeys.authToken)
  return token ? { authorization: `Bearer ${token}` } : {}
}

const buildSearch = (query?: Record<string, unknown>): string => (
  query
    ? `?${Object.entries(query).map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`).join('&')}`
    : ''
)

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const requestByHttp = async <T>(
  method: Method,
  path: string,
  options: RequestOptions<unknown>,
  extraHeaders: Record<string, string> = {},
): Promise<RequestResponse<T>> => {
  const search = buildSearch(cleanPayload(options.query))
  const response = await Taro.request({
    url: `${urlFor(path)}${search}`,
    method,
    timeout: 20000,
    data: cleanPayload(options.data),
    header: {
      'content-type': 'application/json',
      ...authHeader(),
      ...extraHeaders
    },
    dataType: options.responseType === 'text' ? '其他' : 'json',
    responseType: 'text'
  })

  return {
    statusCode: response.statusCode,
    data: response.data as T
  }
}

const requestByCloudContainer = async <T>(
  method: Method,
  path: string,
  options: RequestOptions<unknown>,
  extraHeaders: Record<string, string> = {},
): Promise<RequestResponse<T>> => {
  if (process.env.TARO_ENV !== 'weapp') {
    throw new ApiError({ code: 'CLOUD_CONTAINER_ONLY', message: '云托管内部调用仅支持微信小程序环境' })
  }
  if (!CLOUDBASE_ENV || !CLOUDBASE_SERVICE) {
    throw new ApiError({ code: 'CLOUD_CONTAINER_CONFIG_MISSING', message: '未配置云托管环境或服务标识，请联系管理员' })
  }

  const cloud = (globalThis as {
    wx?: {
      cloud?: {
        callContainer?: <R>(options: {
          config: { env: string }
          path: string
          method: Method
          header: Record<string, string>
          data?: Record<string, unknown>
        }) => Promise<{ statusCode?: number; data: R }>
      }
    }
  }).wx?.cloud

  if (!cloud?.callContainer) {
    throw new ApiError({ code: 'CLOUD_CONTAINER_UNAVAILABLE', message: '当前基础库不支持云托管内部调用' })
  }

  const search = buildSearch(cleanPayload(options.query))
  const response = await cloud.callContainer<T>({
    config: {
      env: CLOUDBASE_ENV
    },
    path: `/${path.replace(/^\//, '')}${search}`,
    method,
    header: {
      'content-type': 'application/json',
      'X-WX-SERVICE': CLOUDBASE_SERVICE,
      ...authHeader(),
      ...extraHeaders
    },
    data: cleanPayload(options.data)
  })

  return {
    statusCode: response.statusCode ?? 200,
    data: response.data
  }
}

const request = async <T>(
  method: Method,
  path: string,
  options: RequestOptions<T> = {}
): Promise<T> => {
  // H6: idempotency key on mutations so a client retry after a network blip
  // doesn't double-execute (e.g. double check-in). The backend treats the same
  // key within a short window as a duplicate and returns the original result.
  const isMutation = method !== 'GET'
  const idempotencyHeader: Record<string, string> = isMutation
    ? { 'idempotency-key': randomUUID() }
    : {}
  const retryOnTransient = options.retryOnTransient ?? (method === 'GET')

  const attempt = async (): Promise<RequestResponse<{ data?: T; error?: ApiErrorShape } | T>> => {
    if (API_MODE === 'cloudcontainer') {
      return requestByCloudContainer<{ data?: T; error?: ApiErrorShape } | T>(method, path, options, idempotencyHeader)
    }
    return requestByHttp<{ data?: T; error?: ApiErrorShape } | T>(method, path, options, idempotencyHeader)
  }

  let response: RequestResponse<{ data?: T; error?: ApiErrorShape } | T>
  try {
    response = await attempt()
  } catch (error) {
    if (error instanceof ApiError) throw error
    const errMsg = typeof (error as { errMsg?: unknown } | undefined)?.errMsg === 'string'
      ? (error as { errMsg: string }).errMsg
      : error instanceof Error
        ? error.message
        : '网络异常，请稍后重试'
    throw new ApiError({ code: 'NETWORK_ERROR', message: errMsg })
  }

  // C7: central 401 handling — clear the dead session and bounce to login.
  if (response.statusCode === 401) {
    clearSession()
    unauthorizedHandler?.()
    throw new ApiError({ code: 'UNAUTHORIZED', message: '登录已失效，请重新登录' }, 401)
  }

  if (response.statusCode >= 500) {
    const err = new ApiError({ code: 'NETWORK_ERROR', message: '网络异常，请稍后重试' }, response.statusCode)
    if (retryOnTransient) {
      await sleep(500)
      try {
        response = await attempt()
      } catch {
        throw err
      }
      if (response.statusCode >= 500) throw err
    } else {
      throw err
    }
  }

  if (options.responseType === 'text') {
    return response.data as T
  }

  const body = response.data as { data?: T; error?: ApiErrorShape } | undefined
  if (!body) {
    throw new ApiError({ code: 'EMPTY_RESPONSE', message: '服务响应为空' })
  }
  if (body.error) {
    throw new ApiError(body.error, response.statusCode)
  }
  if (response.statusCode >= 400) {
    const fallbackMessage =
      typeof (response.data as { message?: unknown } | undefined)?.message === 'string'
        ? (response.data as { message: string }).message
        : typeof response.data === 'string'
          ? response.data
          : `请求失败（${response.statusCode}）`
    throw new ApiError({ code: 'BAD_REQUEST', message: fallbackMessage }, response.statusCode)
  }
  const data = body.data as unknown
  return options.validate ? options.validate(data) : (data as T)
}

export const apiClient = {
  get: <T>(path: string, query?: Record<string, unknown>, validate?: (value: unknown) => T) => request<T>('GET', path, { query, validate }),
  post: <T>(path: string, data?: Record<string, unknown>, validate?: (value: unknown) => T) => request<T>('POST', path, { data, validate }),
  patch: <T>(path: string, data?: Record<string, unknown>, validate?: (value: unknown) => T) => request<T>('PATCH', path, { data, validate }),
  delete: <T>(path: string, validate?: (value: unknown) => T) => request<T>('DELETE', path, { validate }),
  getText: (path: string, query?: Record<string, unknown>) => request<string>('GET', path, { query, responseType: 'text' })
}

export const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

export const hasString = (value: Record<string, unknown>, key: string): boolean =>
  typeof value[key] === 'string'

export const hasNumber = (value: Record<string, unknown>, key: string): boolean =>
  typeof value[key] === 'number' && Number.isFinite(value[key])

export const validateArrayOf = <T>(name: string, guard: (value: unknown) => value is T) => (value: unknown): T[] => {
  if (Array.isArray(value) && value.every(guard)) return value
  throw new ApiError({ code: 'INVALID_RESPONSE', message: `${name} 响应格式异常，请稍后重试` })
}

export const validateObject = <T>(name: string, guard: (value: unknown) => value is T) => (value: unknown): T => {
  if (guard(value)) return value
  throw new ApiError({ code: 'INVALID_RESPONSE', message: `${name} 响应格式异常，请稍后重试` })
}

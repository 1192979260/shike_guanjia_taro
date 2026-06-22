import Taro from '@tarojs/taro'
import type { ApiErrorShape } from '@/models'
import { getString, storageKeys } from '@/utils/storage'

export const API_MODE = String(process.env.TARO_APP_API_MODE || 'http')
export const API_BASE_URL = String(process.env.TARO_APP_API_BASE_URL || '').replace(/\/$/, '')
export const CLOUDBASE_ENV = String(process.env.TARO_APP_CLOUDBASE_ENV || '')
export const CLOUDBASE_SERVICE = String(process.env.TARO_APP_CLOUDBASE_SERVICE || '')

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

type RequestOptions = {
  data?: Record<string, unknown>
  query?: Record<string, unknown>
  responseType?: 'text'
}

type RequestResponse<T> = {
  statusCode: number
  data: T
}

export class ApiError extends Error {
  code: string
  fields?: unknown[]

  constructor(error: ApiErrorShape) {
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
  }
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

const requestByHttp = async <T>(method: Method, path: string, options: RequestOptions): Promise<RequestResponse<T>> => {
  const search = buildSearch(cleanPayload(options.query))
  const response = await Taro.request({
    url: `${urlFor(path)}${search}`,
    method,
    timeout: 20000,
    data: cleanPayload(options.data),
    header: {
      'content-type': 'application/json',
      ...authHeader()
    },
    dataType: options.responseType === 'text' ? '其他' : 'json',
    responseType: 'text'
  })

  return {
    statusCode: response.statusCode,
    data: response.data as T
  }
}

const requestByCloudContainer = async <T>(method: Method, path: string, options: RequestOptions): Promise<RequestResponse<T>> => {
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
      ...authHeader()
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
  options: RequestOptions = {}
): Promise<T> => {
  try {
    const response = API_MODE === 'cloudcontainer'
      ? await requestByCloudContainer<{ data?: T; error?: ApiErrorShape } | T>(method, path, options)
      : await requestByHttp<{ data?: T; error?: ApiErrorShape } | T>(method, path, options)

    if (response.statusCode >= 500) {
      throw new ApiError({ code: 'NETWORK_ERROR', message: '网络异常，请稍后重试' })
    }

    if (options.responseType === 'text') {
      return response.data as T
    }

    const body = response.data as { data?: T; error?: ApiErrorShape } | undefined
    if (!body) {
      throw new ApiError({ code: 'EMPTY_RESPONSE', message: '服务响应为空' })
    }
    if (body.error) {
      throw new ApiError(body.error)
    }
    if (response.statusCode >= 400) {
      const fallbackMessage =
        typeof (response.data as { message?: unknown } | undefined)?.message === 'string'
          ? (response.data as { message: string }).message
          : typeof response.data === 'string'
            ? response.data
            : `请求失败（${response.statusCode}）`
      throw new ApiError({ code: 'BAD_REQUEST', message: fallbackMessage })
    }
    return body.data as T
  } catch (error) {
    if (error instanceof ApiError) throw error
    const errMsg = typeof (error as { errMsg?: unknown } | undefined)?.errMsg === 'string'
      ? (error as { errMsg: string }).errMsg
      : error instanceof Error
        ? error.message
        : '网络异常，请稍后重试'
    throw new ApiError({ code: 'NETWORK_ERROR', message: errMsg })
  }
}

export const apiClient = {
  get: <T>(path: string, query?: Record<string, unknown>) => request<T>('GET', path, { query }),
  post: <T>(path: string, data?: Record<string, unknown>) => request<T>('POST', path, { data }),
  patch: <T>(path: string, data?: Record<string, unknown>) => request<T>('PATCH', path, { data }),
  delete: <T>(path: string) => request<T>('DELETE', path),
  getText: (path: string, query?: Record<string, unknown>) => request<string>('GET', path, { query, responseType: 'text' })
}

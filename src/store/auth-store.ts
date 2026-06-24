import Taro from '@tarojs/taro'
import { create } from 'zustand'
import type { Family, User } from '@/models'
import { authService } from '@/services/auth-service'
import { ApiError, registerUnauthorizedHandler, setAuthToken } from '@/services/api-client'
import { clearSession, getBool, getString, saveSession, setBool, storageKeys } from '@/utils/storage'

interface AuthState {
  isInitialized: boolean
  isLoggedIn: boolean
  isLoading: boolean
  phone?: string
  familyId?: string
  user?: User
  family?: Family
  error?: string
  onboardingDone: boolean
  restoreSession: () => Promise<void>
  login: (phone: string, password: string) => Promise<boolean>
  register: (phone: string, password: string, relation?: User['relation']) => Promise<boolean>
  logout: () => Promise<void>
  clearLocalSession: () => void
  setOnboardingDone: () => void
}

const goLogin = () => {
  const pages = Taro.getCurrentPages()
  const route = pages[pages.length - 1]?.route
  if (route && route !== 'pages/login/index') {
    Taro.reLaunch({ url: '/pages/login/index' })
  }
}

// Register a single global 401 handler so data endpoints (not just /me) bounce
// the user to login when the session dies. Guards against re-entrancy.
let handlingUnauthorized = false
registerUnauthorizedHandler(() => {
  if (handlingUnauthorized) return
  handlingUnauthorized = true
  try {
    // Clearing is already done by the client; just reset store state + navigate.
    useAuthStore.setState({
      isLoggedIn: false,
      user: undefined,
      family: undefined,
      phone: undefined,
      familyId: undefined,
      error: '登录已失效，请重新登录'
    })
    goLogin()
  } finally {
    handlingUnauthorized = false
  }
})

let restoreSessionPromise: Promise<void> | undefined

export const useAuthStore = create<AuthState>((set, get) => ({
  isInitialized: false,
  isLoggedIn: false,
  isLoading: false,
  onboardingDone: false,

  async restoreSession() {
    if (get().isInitialized) return
    if (restoreSessionPromise) return restoreSessionPromise

    restoreSessionPromise = (async () => {
      const onboardingDone = getBool(storageKeys.onboardingDone)
      const token = getString(storageKeys.authToken)
      set({ isLoading: true, onboardingDone })

      if (!token) {
        set({
          isInitialized: true,
          isLoggedIn: false,
          isLoading: false,
          phone: getString(storageKeys.authPhone),
          familyId: getString(storageKeys.familyId),
          onboardingDone
        })
        return
      }

      setAuthToken(token)
      try {
        const data = await authService.me()
        saveSession(data.user.phone, token, data.family.id)
        set({
          isInitialized: true,
          isLoggedIn: true,
          isLoading: false,
          user: data.user,
          family: data.family,
          phone: data.user.phone,
          familyId: data.family.id,
          onboardingDone,
          error: undefined
        })
      } catch (error) {
        clearSession()
        set({
          isInitialized: true,
          isLoggedIn: false,
          isLoading: false,
          user: undefined,
          family: undefined,
          phone: undefined,
          familyId: undefined,
          onboardingDone,
          error: error instanceof ApiError ? error.message : '登录已失效'
        })
        goLogin()
      }
    })().finally(() => {
      restoreSessionPromise = undefined
    })

    return restoreSessionPromise
  },

  async login(phone, password) {
    set({ isLoading: true, error: undefined })
    try {
      const payload = await authService.login(phone, password)
      set({
        isLoading: false,
        isLoggedIn: true,
        user: payload.user,
        family: payload.family,
        phone: payload.user.phone,
        familyId: payload.family.id,
        error: undefined
      })
      return true
    } catch (error) {
      set({ isLoading: false, error: error instanceof Error ? error.message : '登录失败' })
      throw error
    }
  },

  async register(phone, password, relation = 'mother') {
    set({ isLoading: true, error: undefined })
    try {
      const payload = await authService.register(phone, password, relation ?? 'mother')
      set({
        isLoading: false,
        isLoggedIn: true,
        user: payload.user,
        family: payload.family,
        phone: payload.user.phone,
        familyId: payload.family.id,
        error: undefined
      })
      return true
    } catch (error) {
      set({ isLoading: false, error: error instanceof Error ? error.message : '注册失败' })
      throw error
    }
  },

  async logout() {
    await authService.logout()
    get().clearLocalSession()
    goLogin()
  },

  clearLocalSession() {
    clearSession()
    set({
      isLoggedIn: false,
      user: undefined,
      family: undefined,
      phone: undefined,
      familyId: undefined
    })
  },

  setOnboardingDone() {
    setBool(storageKeys.onboardingDone, true)
    set({ onboardingDone: true })
  }
}))

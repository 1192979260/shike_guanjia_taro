import Taro from '@tarojs/taro'
import { defaultReminderSettings, type ReminderSettings, type ThemeSkin } from '@/models'

export const storageKeys = {
  authPhone: 'auth_phone',
  authToken: 'auth_token',
  authLoggedIn: 'auth_logged_in',
  familyId: 'family_id',
  onboardingDone: 'onboarding_done',
  reminderSettings: 'reminder_settings',
  reminderSubscribedLessonIds: 'reminder_subscribed_lesson_ids',
  themeSkin: 'theme_skin',
  localChildren: 'local_children',
  localClasses: 'local_classes',
  localLessons: 'local_lessons',
  lastSyncTime: 'last_sync_time'
} as const

export const getString = (key: string): string | undefined => {
  const value = Taro.getStorageSync<string | undefined>(key)
  return value || undefined
}

export const setString = (key: string, value: string): void => {
  Taro.setStorageSync(key, value)
}

export const getBool = (key: string): boolean => Taro.getStorageSync<boolean>(key) === true

export const setBool = (key: string, value: boolean): void => {
  Taro.setStorageSync(key, value)
}

export const getJson = <T>(key: string): T | undefined => {
  const raw = Taro.getStorageSync<string | undefined>(key)
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as T
  } catch {
    return undefined
  }
}

export const setJson = (key: string, value: unknown): void => {
  Taro.setStorageSync(key, JSON.stringify(value))
}

export const saveSession = (phone: string, token: string, familyId: string): void => {
  setString(storageKeys.authPhone, phone)
  setString(storageKeys.authToken, token)
  setString(storageKeys.familyId, familyId)
  setBool(storageKeys.authLoggedIn, true)
}

export const clearSession = (): void => {
  Taro.removeStorageSync(storageKeys.authToken)
  Taro.removeStorageSync(storageKeys.familyId)
  setString(storageKeys.authPhone, '')
  setBool(storageKeys.authLoggedIn, false)
}

export const cachedReminderSettings = (): ReminderSettings =>
  getJson<ReminderSettings>(storageKeys.reminderSettings) ?? defaultReminderSettings()

export const cacheReminderSettings = (settings: ReminderSettings): void => {
  setJson(storageKeys.reminderSettings, settings)
}

export const cachedReminderSubscribedLessonIds = (): string[] => {
  const ids = getJson<string[]>(storageKeys.reminderSubscribedLessonIds)
  return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : []
}

export const cacheReminderSubscribedLessonIds = (ids: string[]): void => {
  setJson(storageKeys.reminderSubscribedLessonIds, Array.from(new Set(ids)))
}

export const cachedThemeSkin = (): ThemeSkin =>
  (getString(storageKeys.themeSkin) as ThemeSkin | undefined) ?? 'warm'

export const cacheThemeSkin = (skin: ThemeSkin): void => {
  setString(storageKeys.themeSkin, skin)
}

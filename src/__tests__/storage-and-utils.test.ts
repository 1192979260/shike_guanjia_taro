import { describe, expect, it, vi, beforeEach } from 'vitest'
import { defaultReminderSettings } from '@/models'
import { lessonStatusText, percent } from '@/utils/format'
import { hasCompletedOnboardingData, routeAfterLoginUrl, shouldOpenHomePage } from '@/utils/onboarding'
import {
  cachedReminderSettings,
  cachedReminderSubscribedLessonIds,
  cacheReminderSettings,
  cacheReminderSubscribedLessonIds,
  clearSession,
  saveSession,
  storageKeys
} from '@/utils/storage'

const storage = new Map<string, unknown>()

vi.mock('@tarojs/taro', () => ({
  default: {
    getStorageSync: vi.fn((key: string) => storage.get(key)),
    setStorageSync: vi.fn((key: string, value: unknown) => storage.set(key, value)),
    removeStorageSync: vi.fn((key: string) => storage.delete(key))
  }
}))

describe('storage helpers', () => {
  beforeEach(() => storage.clear())

  it('saves and clears auth session keys', () => {
    saveSession('13800138000', 'token-1', 'family-1')
    expect(storage.get(storageKeys.authPhone)).toBe('13800138000')
    expect(storage.get(storageKeys.authToken)).toBe('token-1')
    expect(storage.get(storageKeys.familyId)).toBe('family-1')
    expect(storage.get(storageKeys.authLoggedIn)).toBe(true)

    clearSession()
    expect(storage.get(storageKeys.authToken)).toBeUndefined()
    expect(storage.get(storageKeys.authLoggedIn)).toBe(false)
  })

  it('falls back to default reminder settings', () => {
    expect(cachedReminderSettings().advanceMinutes).toBe(defaultReminderSettings().advanceMinutes)
    const settings = { ...defaultReminderSettings(), advanceMinutes: 120 }
    cacheReminderSettings(settings)
    expect(cachedReminderSettings().advanceMinutes).toBe(120)
  })

  it('caches reminder subscribed lesson ids without duplicates', () => {
    expect(cachedReminderSubscribedLessonIds()).toEqual([])
    cacheReminderSubscribedLessonIds(['lesson-1', 'lesson-1', 'lesson-2'])
    expect(cachedReminderSubscribedLessonIds()).toEqual(['lesson-1', 'lesson-2'])
  })
})

describe('format helpers', () => {
  it('formats known enum strings and percentages', () => {
    expect(lessonStatusText('completed')).toBe('已打卡')
    expect(percent(3, 10)).toBe(30)
    expect(percent(3, 0)).toBe(0)
  })
})

describe('onboarding helpers', () => {
  it('considers onboarding complete only after both child and class exist', () => {
    expect(hasCompletedOnboardingData(0, 0)).toBe(false)
    expect(hasCompletedOnboardingData(1, 0)).toBe(false)
    expect(hasCompletedOnboardingData(1, 1)).toBe(true)
  })

  it('opens home page only after a child exists', () => {
    expect(shouldOpenHomePage(1)).toBe(true)
    expect(shouldOpenHomePage(0)).toBe(false)
  })

  it('routes newly logged-in users without children to add child', () => {
    expect(routeAfterLoginUrl(0)).toBe('/pages/add-child/index?from=login')
    expect(routeAfterLoginUrl(1)).toBe('/pages/home/index')
  })
})

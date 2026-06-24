import { create } from 'zustand'
import type { Lesson, ReminderSettings } from '@/models'
import { reminderService } from '@/services/reminder-service'
import {
  cachedReminderSettings,
  cachedReminderSubscribedLessonIds,
  cacheReminderSettings,
  cacheReminderSubscribedLessonIds
} from '@/utils/storage'
import { toLocalIso, toTimestamp } from '@/utils/date'
import { isLessonActionable } from '@/utils/lesson-flow'

interface ReminderState {
  settings: ReminderSettings
  isLoading: boolean
  isSaving: boolean
  isSubscribing: boolean
  subscriptionTotal: number
  subscriptionCompleted: number
  initialized: boolean
  error?: string
  subscribedLessonIds: string[]
  init: () => void
  syncFromServer: () => Promise<void>
  updateSettings: (settings: ReminderSettings) => Promise<void>
  subscribeLessonReminders: (lessons: Lesson[]) => Promise<boolean>
}

export const useReminderStore = create<ReminderState>((set, get) => ({
  settings: cachedReminderSettings(),
  isLoading: false,
  isSaving: false,
  isSubscribing: false,
  subscriptionTotal: 0,
  subscriptionCompleted: 0,
  initialized: false,
  subscribedLessonIds: cachedReminderSubscribedLessonIds(),

  init() {
    set({
      settings: cachedReminderSettings(),
      subscribedLessonIds: cachedReminderSubscribedLessonIds(),
      initialized: true
    })
  },

  async syncFromServer() {
    set({ isLoading: true, error: undefined })
    try {
      const settings = await reminderService.getReminderSettings()
      cacheReminderSettings(settings)
      set({ settings, isLoading: false })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '同步提醒设置失败', isLoading: false })
    }
  },

  async updateSettings(settings) {
    const local = { ...settings, updatedAt: toLocalIso(new Date()) }
    cacheReminderSettings(local)
    set({ settings: local, isSaving: true, error: undefined })
    try {
      const saved = await reminderService.updateReminderSettings(local)
      cacheReminderSettings(saved)
      set({ settings: saved, isSaving: false })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '保存提醒设置失败', isSaving: false })
    }
  },

  async subscribeLessonReminders(lessons) {
    const settings = get().settings
    const knownSubscribedIds = new Set([...cachedReminderSubscribedLessonIds(), ...get().subscribedLessonIds])
    const seenIds = new Set<string>()
    const targetLessons = lessons.filter((lesson) => {
      if (!isLessonActionable(lesson)) return false
      if (knownSubscribedIds.has(lesson.id)) return false
      if (seenIds.has(lesson.id)) return false
      seenIds.add(lesson.id)
      return true
    })
    if (!settings.enabled) {
      set({ error: '请先启用提醒' })
      return false
    }
    if (targetLessons.length === 0) {
      set({ error: lessons.length > 0 ? '这些课次已登记过提醒' : '暂无可订阅提醒的待上课课次' })
      return false
    }

    set({ isSubscribing: true, error: undefined })
    const sortedLessons = [...targetLessons].sort(
      (a, b) => toTimestamp(a.scheduledDate) - toTimestamp(b.scheduledDate)
    )
    const subscribedLessonIds: string[] = []
    set({
      subscriptionTotal: sortedLessons.length,
      subscriptionCompleted: 0,
      subscribedLessonIds: Array.from(knownSubscribedIds)
    })
    try {
      const lesson = sortedLessons[0]
      await reminderService.requestLessonReminderSubscribe()
      const result = await reminderService.registerLessonReminders({
        advanceMinutes: settings.advanceMinutes,
        lessonIds: [lesson.id],
        page: `/pages/class-detail/index?classId=${lesson.classId}&lessonId=${lesson.id}`
      })
      subscribedLessonIds.push(...result.subscribedLessonIds)
      const nextCachedIds = Array.from(new Set([...cachedReminderSubscribedLessonIds(), ...subscribedLessonIds]))
      cacheReminderSubscribedLessonIds(nextCachedIds)
      set({
        subscribedLessonIds: nextCachedIds,
        subscriptionCompleted: subscribedLessonIds.length,
        isSubscribing: false
      })
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : '订阅上课提醒失败'
      set({
        error: message,
        isSubscribing: false
      })
      return false
    }
  }
}))

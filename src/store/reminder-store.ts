import { create } from 'zustand'
import type { Lesson, ReminderSettings } from '@/models'
import { reminderService } from '@/services/reminder-service'
import { cachedReminderSettings, cacheReminderSettings } from '@/utils/storage'
import { toLocalIso, toTimestamp } from '@/utils/date'
import { isLessonActionable } from '@/utils/lesson-flow'

interface ReminderState {
  settings: ReminderSettings
  isLoading: boolean
  isSaving: boolean
  isSubscribing: boolean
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
  initialized: false,
  subscribedLessonIds: [],

  init() {
    set({ settings: cachedReminderSettings(), initialized: true })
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
    const targetLessons = lessons.filter((lesson) => isLessonActionable(lesson))
    if (!settings.enabled) {
      set({ error: '请先启用提醒' })
      return false
    }
    if (targetLessons.length === 0) {
      set({ error: '暂无可订阅提醒的待上课课次' })
      return false
    }

    set({ isSubscribing: true, error: undefined })
    try {
      await reminderService.requestLessonReminderSubscribe()
      const nearestLesson = [...targetLessons].sort(
        (a, b) => toTimestamp(a.scheduledDate) - toTimestamp(b.scheduledDate)
      )[0]
      const result = await reminderService.registerLessonReminders({
        advanceMinutes: settings.advanceMinutes,
        lessonIds: [nearestLesson.id],
        page: '/pages/home/index'
      })
      set({
        subscribedLessonIds: result.subscribedLessonIds,
        isSubscribing: false
      })
      return true
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '订阅上课提醒失败',
        isSubscribing: false
      })
      return false
    }
  }
}))

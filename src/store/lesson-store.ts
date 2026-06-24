import { create } from 'zustand'
import type { Lesson, LessonStatus } from '@/models'
import { attendanceService } from '@/services/attendance-service'
import { lessonService } from '@/services/lesson-service'
import { addDays, endOfDay, startOfToday, toIso, toTimestamp } from '@/utils/date'
import { isLessonActionable, isLessonCheckedIn, isLessonUpcomingWithin, needsLessonBackfill } from '@/utils/lesson-flow'
import { useDataSyncStore } from './data-sync-store'

interface LessonState {
  lessons: Lesson[]
  /** Derived views — kept in sync from `lessons` via rederive() so the four
   *  arrays can never drift apart (the old code maintained them independently
   *  and loadClassLessons left todayLessons/upcomingLessons stale). */
  todayLessons: Lesson[]
  needsBackfillLessons: Lesson[]
  upcomingLessons: Lesson[]
  isLoading: boolean
  error?: string
  loadLessons: (params?: { classId?: string; childId?: string; startFrom?: Date; endAt?: Date }) => Promise<void>
  loadHomeLessons: () => Promise<void>
  loadTodayLessons: () => Promise<void>
  loadUpcomingLessons: (days?: number, childId?: string, classId?: string) => Promise<void>
  loadClassLessons: (classId: string) => Promise<void>
  createLesson: (classId: string, scheduledDate: string, scheduledEndDate?: string | null) => Promise<Lesson | undefined>
  checkinLesson: (lessonId: string, options?: { actualStartTime?: string; actualEndTime?: string; notes?: string; backdated?: boolean }) => Promise<boolean>
  cancelCheckIn: (lessonId: string) => Promise<boolean>
  requestLeave: (lessonId: string, reason?: string | null, options?: { scheduledDate?: string; scheduledEndDate?: string | null }) => Promise<boolean>
  updateLesson: (lessonId: string, data: { scheduledDate?: string; scheduledEndDate?: string; status?: LessonStatus; notes?: string | null }) => Promise<Lesson | undefined>
  deleteLesson: (lessonId: string) => Promise<boolean>
  upsertLesson: (lesson: Lesson) => void
  removeClassLessons: (classId: string) => void
}

const sortLessons = (items: Lesson[]) =>
  [...items].sort((a, b) => toTimestamp(a.scheduledDate) - toTimestamp(b.scheduledDate))

const rederive = (lessons: Lesson[]) => ({
  todayLessons: sortLessons(lessons.filter((lesson) => isLessonActionable(lesson) && isToday(lesson))),
  needsBackfillLessons: sortLessons(lessons.filter((lesson) => needsLessonBackfill(lesson))),
  upcomingLessons: sortLessons(lessons.filter((lesson) => isLessonActionable(lesson) && isLessonUpcomingWithin(lesson, 3)))
})

const isToday = (lesson: Lesson): boolean => {
  const start = startOfToday().getTime()
  const end = endOfDay(startOfToday()).getTime()
  const t = toTimestamp(lesson.scheduledDate)
  return t >= start && t <= end
}

export const useLessonStore = create<LessonState>((set, get) => ({
  lessons: [],
  todayLessons: [],
  needsBackfillLessons: [],
  upcomingLessons: [],
  isLoading: false,

  async loadLessons(params = {}) {
    set({ isLoading: true, error: undefined })
    try {
      if (params.classId) {
        await get().loadClassLessons(params.classId)
      } else {
        const start = params.startFrom ?? startOfToday()
        const end = params.endAt ?? endOfDay(addDays(start, 30))
        const lessons = await lessonService.getLessonsInRange({ start: toIso(start), end: toIso(end), childId: params.childId })
        const sorted = sortLessons(lessons)
        set({ lessons: sorted, ...rederive(sorted), isLoading: false })
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载课次失败', isLoading: false })
    }
  },

  async loadHomeLessons() {
    set({ isLoading: true, error: undefined })
    try {
      const payload = await lessonService.getHomeLessons()
      // Merge home payload into the canonical lessons array so derived views stay consistent.
      const existing = get().lessons
      const merged = mergeLessons(existing, [...payload.todayLessons, ...payload.needsBackfillLessons])
      set({ lessons: sortLessons(merged), ...rederive(sortLessons(merged)), isLoading: false })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载首页课程失败', isLoading: false })
    }
  },

  async loadTodayLessons() {
    set({ isLoading: true, error: undefined })
    try {
      const todayLessons = await lessonService.getTodayLessons()
      const merged = mergeLessons(get().lessons, todayLessons)
      set({ lessons: sortLessons(merged), ...rederive(sortLessons(merged)), isLoading: false })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载今日课程失败', isLoading: false })
    }
  },

  async loadUpcomingLessons(days = 3, childId, classId) {
    set({ isLoading: true, error: undefined })
    try {
      const lessons = await lessonService.getUpcomingLessons(days, childId, classId)
      const scopedLessons = replaceUpcomingLessons(get().lessons, lessons, days, classId)
      const merged = mergeLessons(scopedLessons, lessons)
      set({ lessons: sortLessons(merged), ...rederive(sortLessons(merged)), isLoading: false })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载课表失败', isLoading: false })
    }
  },

  async loadClassLessons(classId) {
    set({ isLoading: true, error: undefined })
    try {
      const classLessons = await lessonService.getClassLessons(classId)
      const others = get().lessons.filter((lesson) => lesson.classId !== classId)
      const merged = sortLessons([...others, ...classLessons])
      set({ lessons: merged, ...rederive(merged), isLoading: false })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载班级课次失败', isLoading: false })
    }
  },

  async createLesson(classId, scheduledDate, scheduledEndDate) {
    set({ isLoading: true, error: undefined })
    try {
      const lesson = await lessonService.addManualLesson({ classId, scheduledDate, scheduledEndDate })
      get().upsertLesson(lesson)
      set({ isLoading: false })
      useDataSyncStore.getState().markDataDirty()
      return lesson
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '添加课次失败', isLoading: false })
      return undefined
    }
  },

  async checkinLesson(lessonId, options) {
    set({ isLoading: true, error: undefined })
    try {
      const targetLesson = get().lessons.find((lesson) => lesson.id === lessonId)
      if (targetLesson && isLessonCheckedIn(targetLesson)) {
        set({ isLoading: false })
        return true
      }
      const shouldBackfill = options?.backdated || (targetLesson ? needsLessonBackfill(targetLesson) : false)
      if (shouldBackfill) {
        await attendanceService.backfillCheckIn({
          lessonId,
          actualStartTime: options?.actualStartTime ?? targetLesson?.scheduledDate,
          actualEndTime: options?.actualEndTime ?? targetLesson?.scheduledEndDate ?? targetLesson?.scheduledDate,
          notes: options?.notes ?? '补打卡',
          type: 'backdated'
        })
      } else {
        await attendanceService.checkIn({
          lessonId,
          actualStartTime: options?.actualStartTime,
          actualEndTime: options?.actualEndTime,
          notes: options?.notes
        })
      }
      const updated = await lessonService.getLesson(lessonId)
      get().upsertLesson(updated)
      set({ isLoading: false })
      useDataSyncStore.getState().markDataDirty()
      return true
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '打卡失败', isLoading: false })
      throw (error instanceof Error ? error : new Error('打卡失败'))
    }
  },

  async cancelCheckIn(lessonId) {
    set({ isLoading: true, error: undefined })
    try {
      await attendanceService.cancelCheckIn(lessonId)
      const updated = await lessonService.getLesson(lessonId)
      get().upsertLesson(updated)
      set({ isLoading: false })
      useDataSyncStore.getState().markDataDirty()
      return true
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '取消打卡失败', isLoading: false })
      // Re-throw so the page can surface the error consistently (M13: stop swallowing).
      throw error instanceof Error ? error : new Error('取消打卡失败')
    }
  },

  async requestLeave(lessonId, reason, options) {
    set({ isLoading: true, error: undefined })
    try {
      await attendanceService.requestLeave({ lessonId, reason, scheduledDate: options?.scheduledDate, scheduledEndDate: options?.scheduledEndDate })
      const updated = await lessonService.getLesson(lessonId)
      get().upsertLesson(updated)
      set({ isLoading: false })
      useDataSyncStore.getState().markDataDirty()
      return true
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '请假失败', isLoading: false })
      throw error instanceof Error ? error : new Error('请假失败')
    }
  },

  async updateLesson(lessonId, data) {
    set({ isLoading: true, error: undefined })
    try {
      const updated = await lessonService.updateLesson(lessonId, data)
      get().upsertLesson(updated)
      set({ isLoading: false })
      useDataSyncStore.getState().markDataDirty()
      return updated
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '更新课次失败', isLoading: false })
      return undefined
    }
  },

  async deleteLesson(lessonId) {
    set({ isLoading: true, error: undefined })
    try {
      await lessonService.deleteLesson(lessonId)
      const lessons = get().lessons.filter((item) => item.id !== lessonId)
      set({ lessons, ...rederive(lessons), isLoading: false })
      useDataSyncStore.getState().markDataDirty()
      return true
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '删除课次失败', isLoading: false })
      return false
    }
  },

  upsertLesson(lesson) {
    const others = get().lessons.filter((item) => item.id !== lesson.id)
    const lessons = sortLessons([...others, lesson])
    set({ lessons, ...rederive(lessons) })
  },

  removeClassLessons(classId) {
    const lessons = get().lessons.filter((item) => item.classId !== classId)
    set({ lessons, ...rederive(lessons) })
  }
}))

/** Merges incoming lessons into the existing set by id (incoming wins). */
function mergeLessons(existing: Lesson[], incoming: Lesson[]): Lesson[] {
  const byId = new Map<string, Lesson>(existing.map((item) => [item.id, item]))
  for (const item of incoming) byId.set(item.id, item)
  return [...byId.values()]
}

function replaceUpcomingLessons(existing: Lesson[], incoming: Lesson[], days: number, classId?: string): Lesson[] {
  const incomingIds = new Set(incoming.map((item) => item.id))
  return existing.filter((lesson) => {
    if (classId && lesson.classId !== classId) return true
    return !isLessonUpcomingWithin(lesson, days)
      || incomingIds.has(lesson.id)
  })
}

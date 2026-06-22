import { create } from 'zustand'
import type { Lesson, LessonStatus } from '@/models'
import { attendanceService } from '@/services/attendance-service'
import { lessonService } from '@/services/lesson-service'
import { addDays, endOfDay, startOfToday, toIso, toTimestamp } from '@/utils/date'
import { isLessonActionable, isLessonUpcomingWithin, needsLessonBackfill } from '@/utils/lesson-flow'
import { useDataSyncStore } from './data-sync-store'

interface LessonState {
  lessons: Lesson[]
  todayLessons: Lesson[]
  needsBackfillLessons: Lesson[]
  upcomingLessons: Lesson[]
  isLoading: boolean
  error?: string
  loadLessons: (params?: { classId?: string; startFrom?: Date; endAt?: Date }) => Promise<void>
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
}

const sortLessons = (items: Lesson[]) =>
  [...items].sort((a, b) => toTimestamp(a.scheduledDate) - toTimestamp(b.scheduledDate))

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
        const lessons = await lessonService.getLessonsInRange({ start: toIso(start), end: toIso(end) })
        set({
          lessons: sortLessons(lessons),
          upcomingLessons: sortLessons(lessons.filter((lesson) => isLessonUpcomingWithin(lesson, 3))),
          needsBackfillLessons: sortLessons(lessons.filter((lesson) => needsLessonBackfill(lesson)))
        })
      }
      set({ isLoading: false })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载课次失败', isLoading: false })
    }
  },

  async loadHomeLessons() {
    set({ isLoading: true, error: undefined })
    try {
      const payload = await lessonService.getHomeLessons()
      set({
        todayLessons: sortLessons(payload.todayLessons.filter((lesson) => isLessonActionable(lesson))),
        needsBackfillLessons: sortLessons(payload.needsBackfillLessons),
        isLoading: false
      })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载首页课程失败', isLoading: false })
    }
  },

  async loadTodayLessons() {
    set({ isLoading: true, error: undefined })
    try {
      const todayLessons = await lessonService.getTodayLessons()
      set({
        todayLessons: sortLessons(todayLessons.filter((lesson) => isLessonActionable(lesson))),
        needsBackfillLessons: sortLessons(todayLessons.filter((lesson) => needsLessonBackfill(lesson))),
        isLoading: false
      })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载今日课程失败', isLoading: false })
    }
  },

  async loadUpcomingLessons(days = 3, childId, classId) {
    set({ isLoading: true, error: undefined })
    try {
      const lessons = await lessonService.getUpcomingLessons(days, childId, classId)
      set({ upcomingLessons: sortLessons(lessons.filter((lesson) => isLessonActionable(lesson))), isLoading: false })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载课表失败', isLoading: false })
    }
  },

  async loadClassLessons(classId) {
    set({ isLoading: true, error: undefined })
    try {
      const classLessons = await lessonService.getClassLessons(classId)
      const others = get().lessons.filter((lesson) => lesson.classId !== classId)
      set({
        lessons: sortLessons([...others, ...classLessons]),
        needsBackfillLessons: sortLessons([...get().needsBackfillLessons.filter((lesson) => lesson.classId !== classId), ...classLessons.filter((lesson) => needsLessonBackfill(lesson))]),
        isLoading: false
      })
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
      if (options?.backdated) {
        await attendanceService.backfillCheckIn({
          lessonId,
          actualStartTime: options.actualStartTime,
          actualEndTime: options.actualEndTime,
          notes: options.notes,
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
      set({
        todayLessons: get().todayLessons.map((item) => (item.id === lessonId ? updated : item)),
        needsBackfillLessons: get().needsBackfillLessons.filter((item) => item.id !== lessonId),
        upcomingLessons: get().upcomingLessons.map((item) => (item.id === lessonId ? updated : item)).filter((item) => isLessonActionable(item)),
        isLoading: false
      })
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
      set({
        todayLessons: get().todayLessons.map((item) => (item.id === lessonId ? updated : item)),
        needsBackfillLessons: needsLessonBackfill(updated)
          ? sortLessons([...get().needsBackfillLessons.filter((item) => item.id !== lessonId), updated])
          : get().needsBackfillLessons.filter((item) => item.id !== lessonId),
        isLoading: false
      })
      useDataSyncStore.getState().markDataDirty()
      return true
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '取消打卡失败', isLoading: false })
      return false
    }
  },

  async requestLeave(lessonId, reason, options) {
    set({ isLoading: true, error: undefined })
    try {
      await attendanceService.requestLeave({ lessonId, reason, scheduledDate: options?.scheduledDate, scheduledEndDate: options?.scheduledEndDate })
      const updated = await lessonService.getLesson(lessonId)
      get().upsertLesson(updated)
      set({
        todayLessons: get().todayLessons.map((item) => (item.id === lessonId ? updated : item)),
        needsBackfillLessons: get().needsBackfillLessons.filter((item) => item.id !== lessonId),
        upcomingLessons: get().upcomingLessons.filter((item) => item.id !== lessonId),
        isLoading: false
      })
      useDataSyncStore.getState().markDataDirty()
      return true
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '请假失败', isLoading: false })
      return false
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
      set({
        lessons: get().lessons.filter((item) => item.id !== lessonId),
        todayLessons: get().todayLessons.filter((item) => item.id !== lessonId),
        needsBackfillLessons: get().needsBackfillLessons.filter((item) => item.id !== lessonId),
        upcomingLessons: get().upcomingLessons.filter((item) => item.id !== lessonId),
        isLoading: false
      })
      useDataSyncStore.getState().markDataDirty()
      return true
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '删除课次失败', isLoading: false })
      return false
    }
  },

  upsertLesson(lesson) {
    const others = get().lessons.filter((item) => item.id !== lesson.id)
    set({
      lessons: sortLessons([...others, lesson]),
      needsBackfillLessons: needsLessonBackfill(lesson)
        ? sortLessons([...get().needsBackfillLessons.filter((item) => item.id !== lesson.id), lesson])
        : get().needsBackfillLessons.filter((item) => item.id !== lesson.id),
      upcomingLessons: isLessonUpcomingWithin(lesson, 3)
        ? sortLessons([...get().upcomingLessons.filter((item) => item.id !== lesson.id), lesson])
        : get().upcomingLessons.filter((item) => item.id !== lesson.id)
    })
  }
}))

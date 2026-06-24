import { create } from 'zustand'
import type { ClassStatus, TrainingClass } from '@/models'
import { classService, type ClassPayload } from '@/services/class-service'
import { classIconName } from '@/utils/class-icons'
import { toTimestamp } from '@/utils/date'
import { useDataSyncStore } from './data-sync-store'
import { useLessonStore } from './lesson-store'

interface ClassState {
  classes: TrainingClass[]
  isLoading: boolean
  error?: string
  selectedChildId?: string
  selectedCourse?: string
  activeClasses: () => TrainingClass[]
  endedClasses: () => TrainingClass[]
  filteredClasses: () => TrainingClass[]
  uniqueCourses: () => string[]
  setChildFilter: (childId?: string) => void
  setCourseFilter: (course?: string) => void
  clearCourseFilter: () => void
  loadClasses: (childId?: string, status?: ClassStatus) => Promise<void>
  addClass: (payload: ClassPayload) => Promise<TrainingClass>
  updateClass: (classId: string, payload: Partial<ClassPayload>) => Promise<TrainingClass>
  updateScheduleRule: (classId: string, data: { startTime: string; recurringRule: ClassPayload['recurringRule'] }) => Promise<TrainingClass>
  deleteClass: (classId: string) => Promise<void>
  pauseClass: (classId: string) => Promise<void>
  resumeClass: (classId: string) => Promise<void>
  endClass: (classId: string) => Promise<void>
  renewClass: (classId: string, newTotalHours: number, newTotalFee: number) => Promise<TrainingClass>
  upsertClass: (cls: TrainingClass) => void
}

const normalizeClass = (cls: TrainingClass): TrainingClass => ({
  ...cls,
  icon: classIconName(cls.icon),
  historicalUsedHours: cls.historicalUsedHours ?? cls.usedHours
})

const sortedClasses = (items: TrainingClass[]) =>
  [...items].map(normalizeClass).sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt))

export const useClassStore = create<ClassState>((set, get) => ({
  classes: [],
  isLoading: false,

  activeClasses: () => get().classes.filter((cls) => cls.status === 'active'),
  endedClasses: () => get().classes.filter((cls) => cls.status === 'ended'),
  filteredClasses: () => get().classes.filter((cls) => {
    const state = get()
    if (state.selectedChildId && cls.childId !== state.selectedChildId) return false
    if (state.selectedCourse && cls.courseName !== state.selectedCourse) return false
    return true
  }),
  uniqueCourses: () => {
    const state = get()
    return Array.from(new Set(
      state.classes
        .filter((cls) => !state.selectedChildId || cls.childId === state.selectedChildId)
        .map((cls) => cls.courseName.trim())
        .filter(Boolean)
    )).sort()
  },

  setChildFilter(childId) {
    set({ selectedChildId: childId, selectedCourse: undefined })
  },

  setCourseFilter(course) {
    set({ selectedCourse: course })
  },

  clearCourseFilter() {
    set({ selectedCourse: undefined })
  },

  async loadClasses(childId, status) {
    set({ isLoading: true, error: undefined })
    try {
      const classes = await classService.getClasses({ childId, status })
      set({ classes: sortedClasses(classes), isLoading: false })
      const selectedCourse = get().selectedCourse
      if (selectedCourse && !get().uniqueCourses().includes(selectedCourse)) {
        set({ selectedCourse: undefined })
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载班级失败', isLoading: false })
    }
  },

  async addClass(payload) {
    set({ isLoading: true, error: undefined })
    try {
      const cls = await classService.createClass(payload)
      set({ classes: sortedClasses([...get().classes, cls]), isLoading: false })
      useDataSyncStore.getState().markDataDirty()
      return cls
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '新增班级失败', isLoading: false })
      throw error
    }
  },

  async updateClass(classId, payload) {
    set({ isLoading: true, error: undefined })
    try {
      const updated = await classService.updateClass(classId, payload)
      get().upsertClass(updated)
      set({ isLoading: false })
      useDataSyncStore.getState().markDataDirty()
      return updated
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '更新班级失败', isLoading: false })
      throw error
    }
  },

  async deleteClass(classId) {
    set({ isLoading: true, error: undefined })
    try {
      await classService.deleteClass(classId)
      set({ classes: get().classes.filter((cls) => cls.id !== classId), isLoading: false })
      useLessonStore.getState().removeClassLessons(classId)
      useDataSyncStore.getState().markDataDirty()
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '删除班级失败', isLoading: false })
    }
  },

  async updateScheduleRule(classId, data) {
    const updated = await classService.updateScheduleRule(classId, data)
    get().upsertClass(updated)
    useDataSyncStore.getState().markDataDirty()
    return updated
  },

  async pauseClass(classId) {
    const updated = await classService.pauseClass(classId)
    get().upsertClass(updated)
    useDataSyncStore.getState().markDataDirty()
  },

  async resumeClass(classId) {
    const updated = await classService.resumeClass(classId)
    get().upsertClass(updated)
    useDataSyncStore.getState().markDataDirty()
  },

  async endClass(classId) {
    const updated = await classService.endClass(classId)
    get().upsertClass(updated)
    useDataSyncStore.getState().markDataDirty()
  },

  async renewClass(classId, newTotalHours, newTotalFee) {
    const updated = await classService.renewClass(classId, { newTotalHours, newTotalFee })
    get().upsertClass(updated)
    useDataSyncStore.getState().markDataDirty()
    return updated
  },

  upsertClass(cls) {
    const others = get().classes.filter((item) => item.id !== cls.id)
    set({ classes: sortedClasses([...others, normalizeClass(cls)]) })
  }
}))

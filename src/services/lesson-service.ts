import { apiClient, hasString, isObject, validateArrayOf, validateObject } from './api-client'
import type { Lesson, LessonChangeRecord, LessonHomePayload, LessonStatus } from '@/models'

const isLesson = (value: unknown): value is Lesson =>
  isObject(value) && hasString(value, 'id') && hasString(value, 'classId') && hasString(value, 'scheduledDate') && hasString(value, 'status')

const isLessonChangeRecord = (value: unknown): value is LessonChangeRecord =>
  isObject(value) && hasString(value, 'id') && hasString(value, 'lessonId') && hasString(value, 'classId') && hasString(value, 'childId') && hasString(value, 'type') && hasString(value, 'status') && hasString(value, 'createdAt')

const isLessonHomePayload = (value: unknown): value is LessonHomePayload =>
  isObject(value) && Array.isArray(value.todayLessons) && value.todayLessons.every(isLesson) && Array.isArray(value.needsBackfillLessons) && value.needsBackfillLessons.every(isLesson)

const validateLesson = validateObject<Lesson>('课次', isLesson)
const validateLessonList = validateArrayOf<Lesson>('课次列表', isLesson)
const validateLessonChange = validateObject<LessonChangeRecord>('调课记录', isLessonChangeRecord)
const validateLessonHome = validateObject<LessonHomePayload>('首页课次', isLessonHomePayload)

export const lessonService = {
  getLesson(lessonId: string): Promise<Lesson> {
    return apiClient.get(`/api/lessons/${lessonId}`, undefined, validateLesson)
  },

  getClassLessons(classId: string): Promise<Lesson[]> {
    return apiClient.get(`/api/classes/${classId}/lessons`, undefined, validateLessonList)
  },

  getLessonsInRange(query: { start: string; end: string; childId?: string; classId?: string }): Promise<Lesson[]> {
    return apiClient.get('/api/lessons/range', query, validateLessonList)
  },

  getTodayLessons(): Promise<Lesson[]> {
    return apiClient.get('/api/lessons/today', undefined, validateLessonList)
  },

  getHomeLessons(): Promise<LessonHomePayload> {
    return apiClient.get('/api/lessons/home', undefined, validateLessonHome)
  },

  getUpcomingLessons(days = 3, childId?: string, classId?: string): Promise<Lesson[]> {
    return apiClient.get('/api/lessons/upcoming', { days, childId, classId }, validateLessonList)
  },

  addManualLesson(data: { classId: string; scheduledDate: string; scheduledEndDate?: string | null }): Promise<Lesson> {
    return apiClient.post('/api/lessons/manual', data, validateLesson)
  },

  leaveLesson(data: { lessonId: string; reason?: string | null; scheduledDate?: string; scheduledEndDate?: string | null }): Promise<LessonChangeRecord> {
    return apiClient.post(`/api/lessons/${data.lessonId}/leave`, data as unknown as Record<string, unknown>, validateLessonChange)
  },

  rescheduleLesson(lessonId: string, data: { scheduledDate: string; scheduledEndDate?: string | null; reason?: string | null; description?: string | null }): Promise<LessonChangeRecord> {
    return apiClient.post(`/api/lessons/${lessonId}/reschedule`, {
      newScheduledDate: data.scheduledDate,
      newScheduledEndDate: data.scheduledEndDate,
      reason: data.reason,
      description: data.description
    }, validateLessonChange)
  },

  updateLesson(lessonId: string, data: { scheduledDate?: string; scheduledEndDate?: string; status?: LessonStatus; notes?: string | null }): Promise<Lesson> {
    return apiClient.patch(`/api/lessons/${lessonId}`, data, validateLesson)
  },

  deleteLesson(lessonId: string): Promise<Record<string, never>> {
    return apiClient.delete(`/api/lessons/${lessonId}`)
  }
}

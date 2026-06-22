import { ApiError, apiClient } from './api-client'
import type { Lesson, LessonChangeRecord, LessonHomePayload, LessonStatus } from '@/models'

export const lessonService = {
  getLesson(lessonId: string): Promise<Lesson> {
    return apiClient.get(`/api/lessons/${lessonId}`)
  },

  getClassLessons(classId: string): Promise<Lesson[]> {
    return apiClient.get(`/api/classes/${classId}/lessons`)
  },

  getLessonsInRange(query: { start: string; end: string; childId?: string; classId?: string }): Promise<Lesson[]> {
    return apiClient.get('/api/lessons/range', query)
  },

  getTodayLessons(): Promise<Lesson[]> {
    return apiClient.get('/api/lessons/today')
  },

  async getHomeLessons(): Promise<LessonHomePayload> {
    try {
      return await apiClient.get('/api/lessons/home')
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      const todayLessons = await apiClient.get<Lesson[]>('/api/lessons/today')
      return {
        todayLessons,
        needsBackfillLessons: []
      }
    }
  },

  getUpcomingLessons(days = 3, childId?: string, classId?: string): Promise<Lesson[]> {
    return apiClient.get('/api/lessons/upcoming', { days, childId, classId })
  },

  addManualLesson(data: { classId: string; scheduledDate: string; scheduledEndDate?: string | null }): Promise<Lesson> {
    return apiClient.post('/api/lessons/manual', data)
  },

  leaveLesson(data: { lessonId: string; reason?: string | null; scheduledDate?: string; scheduledEndDate?: string | null }): Promise<LessonChangeRecord> {
    return apiClient.post(`/api/lessons/${data.lessonId}/leave`, data as unknown as Record<string, unknown>)
  },

  rescheduleLesson(lessonId: string, data: { scheduledDate: string; scheduledEndDate?: string | null; reason?: string | null; description?: string | null }): Promise<LessonChangeRecord> {
    return apiClient.post(`/api/lessons/${lessonId}/reschedule`, {
      newScheduledDate: data.scheduledDate,
      newScheduledEndDate: data.scheduledEndDate,
      reason: data.reason,
      description: data.description
    })
  },

  updateLesson(lessonId: string, data: { scheduledDate?: string; scheduledEndDate?: string; status?: LessonStatus; notes?: string | null }): Promise<Lesson> {
    return apiClient.patch(`/api/lessons/${lessonId}`, data)
  },

  deleteLesson(lessonId: string): Promise<Record<string, never>> {
    return apiClient.delete(`/api/lessons/${lessonId}`)
  }
}

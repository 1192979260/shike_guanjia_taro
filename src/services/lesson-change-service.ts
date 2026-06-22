import { ApiError, apiClient } from './api-client'
import type { LessonChangeRecord } from '@/models'

export const lessonChangeService = {
  async getClassLessonChanges(classId: string): Promise<LessonChangeRecord[]> {
    try {
      return await apiClient.get(`/api/classes/${classId}/lesson-change-records`)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      return []
    }
  },

  revokeLessonChange(changeRecordId: string): Promise<Record<string, never>> {
    return apiClient.post(`/api/lesson-change-records/${changeRecordId}/revoke`)
  },

  requestLessonLeave(lessonId: string, data: { scheduledDate?: string; scheduledEndDate?: string | null; reason?: string | null }) {
    return apiClient.post<LessonChangeRecord>(`/api/lessons/${lessonId}/leave`, data as Record<string, unknown>)
  },

  rescheduleLesson(lessonId: string, data: { scheduledDate: string; scheduledEndDate?: string | null; reason?: string | null; description?: string | null }) {
    return apiClient.post<LessonChangeRecord>(`/api/lessons/${lessonId}/reschedule`, {
      newScheduledDate: data.scheduledDate,
      newScheduledEndDate: data.scheduledEndDate,
      reason: data.reason,
      description: data.description
    })
  }
}

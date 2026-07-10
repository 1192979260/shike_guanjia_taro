import { apiClient } from './api-client'
import type { LessonChangeRecord } from '@/models'

export const lessonChangeService = {
  /** Surfaces errors to the caller rather than silently returning []. The
   *  class-detail page distinguishes "no records" from "failed to load". */
  getClassLessonChanges(classId: string): Promise<LessonChangeRecord[]> {
    return apiClient.get(`/api/classes/${classId}/lesson-change-records`)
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
  },

  postponeLesson(lessonId: string, data: { reason?: string | null; description?: string | null }) {
    return apiClient.post<LessonChangeRecord>(`/api/lessons/${lessonId}/postpone`, {
      reason: data.reason,
      description: data.description
    })
  }
}

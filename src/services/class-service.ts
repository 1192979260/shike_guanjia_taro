import { ApiError, apiClient } from './api-client'
import type { ClassStatus, RecurringRule, TrainingClass } from '@/models'

export interface ClassPayload {
  childId: string
  institutionName: string
  className: string
  courseName: string
  teacherName?: string | null
  teacherPhone?: string | null
  totalHours: number
  historicalUsedHours?: number
  usedHours?: number
  totalFee: number
  startTime: string
  endTime?: string | null
  recurringRule: RecurringRule
  status?: ClassStatus
  notes?: string | null
}

export const classService = {
  createClass(data: ClassPayload): Promise<TrainingClass> {
    return apiClient.post('/api/classes', data as unknown as Record<string, unknown>)
  },

  updateClass(classId: string, data: Partial<ClassPayload>): Promise<TrainingClass> {
    return apiClient.patch(`/api/classes/${classId}`, data as Record<string, unknown>)
  },

  deleteClass(classId: string): Promise<Record<string, never>> {
    return apiClient.delete(`/api/classes/${classId}`)
  },

  getClass(classId: string): Promise<TrainingClass> {
    return apiClient.get(`/api/classes/${classId}`)
  },

  getClasses(query?: { childId?: string; status?: ClassStatus }): Promise<TrainingClass[]> {
    return apiClient.get('/api/classes', query)
  },

  getActiveClasses(): Promise<TrainingClass[]> {
    return apiClient.get('/api/classes/active')
  },

  getCompletedClasses(): Promise<TrainingClass[]> {
    return apiClient.get('/api/classes/completed')
  },

  pauseClass(classId: string): Promise<TrainingClass> {
    return apiClient.post(`/api/classes/${classId}/pause`)
  },

  resumeClass(classId: string): Promise<TrainingClass> {
    return apiClient.post(`/api/classes/${classId}/resume`)
  },

  endClass(classId: string): Promise<TrainingClass> {
    return apiClient.post(`/api/classes/${classId}/end`)
  },

  renewClass(classId: string, data: { newTotalHours: number; newTotalFee: number }): Promise<TrainingClass> {
    return apiClient.post(`/api/classes/${classId}/renew`, data)
  },

  async updateScheduleRule(classId: string, data: { startTime: string; recurringRule: RecurringRule }) {
    try {
      return await apiClient.patch<TrainingClass>(`/api/classes/${classId}/schedule-rule`, data as Record<string, unknown>)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      return apiClient.patch<TrainingClass>(`/api/classes/${classId}`, data as Record<string, unknown>)
    }
  },

  generateLessons(classId: string) {
    return apiClient.post(`/api/classes/${classId}/generate-lessons`)
  },

  async regenerateLessons(classId: string) {
    try {
      return await apiClient.post<TrainingClass>(`/api/classes/${classId}/regenerate-lessons`)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      return apiClient.post<TrainingClass>(`/api/classes/${classId}/generate-lessons`)
    }
  }
}

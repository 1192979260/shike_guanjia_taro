import { apiClient, hasNumber, hasString, isObject, validateArrayOf, validateObject } from './api-client'
import type { ClassStatus, RecurringRule, TrainingClass } from '@/models'

const isClassStatus = (value: unknown): value is ClassStatus =>
  value === 'active' || value === 'paused' || value === 'ended'

const isTrainingClass = (value: unknown): value is TrainingClass =>
  isObject(value) &&
  hasString(value, 'id') &&
  hasString(value, 'childId') &&
  hasString(value, 'familyId') &&
  hasString(value, 'institutionName') &&
  hasString(value, 'className') &&
  hasString(value, 'courseName') &&
  hasNumber(value, 'totalHours') &&
  hasNumber(value, 'usedHours') &&
  hasNumber(value, 'remainingHours') &&
  hasNumber(value, 'totalFee') &&
  hasString(value, 'startTime') &&
  isObject(value.recurringRule) &&
  isClassStatus(value.status)

const validateTrainingClass = validateObject<TrainingClass>('班级', isTrainingClass)
const validateTrainingClassList = validateArrayOf<TrainingClass>('班级列表', isTrainingClass)

export interface ClassPayload {
  childId: string
  institutionName: string
  className: string
  courseName: string
  icon?: string | null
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
    return apiClient.post('/api/classes', data as unknown as Record<string, unknown>, validateTrainingClass)
  },

  updateClass(classId: string, data: Partial<ClassPayload>): Promise<TrainingClass> {
    return apiClient.patch(`/api/classes/${classId}`, data as Record<string, unknown>, validateTrainingClass)
  },

  deleteClass(classId: string): Promise<Record<string, never>> {
    return apiClient.delete(`/api/classes/${classId}`)
  },

  getClass(classId: string): Promise<TrainingClass> {
    return apiClient.get(`/api/classes/${classId}`, undefined, validateTrainingClass)
  },

  getClasses(query?: { childId?: string; status?: ClassStatus }): Promise<TrainingClass[]> {
    return apiClient.get('/api/classes', query, validateTrainingClassList)
  },

  getActiveClasses(): Promise<TrainingClass[]> {
    return apiClient.get('/api/classes/active', undefined, validateTrainingClassList)
  },

  getCompletedClasses(): Promise<TrainingClass[]> {
    return apiClient.get('/api/classes/completed', undefined, validateTrainingClassList)
  },

  pauseClass(classId: string): Promise<TrainingClass> {
    return apiClient.post(`/api/classes/${classId}/pause`, undefined, validateTrainingClass)
  },

  resumeClass(classId: string): Promise<TrainingClass> {
    return apiClient.post(`/api/classes/${classId}/resume`, undefined, validateTrainingClass)
  },

  endClass(classId: string): Promise<TrainingClass> {
    return apiClient.post(`/api/classes/${classId}/end`, undefined, validateTrainingClass)
  },

  renewClass(classId: string, data: { newTotalHours: number; newTotalFee: number }): Promise<TrainingClass> {
    return apiClient.post(`/api/classes/${classId}/renew`, data, validateTrainingClass)
  },

  updateScheduleRule(classId: string, data: { startTime: string; recurringRule: RecurringRule }): Promise<TrainingClass> {
    return apiClient.patch<TrainingClass>(`/api/classes/${classId}/schedule-rule`, data as Record<string, unknown>, validateTrainingClass)
  },

  generateLessons(classId: string) {
    return apiClient.post(`/api/classes/${classId}/generate-lessons`)
  },

  regenerateLessons(classId: string): Promise<TrainingClass> {
    return apiClient.post<TrainingClass>(`/api/classes/${classId}/regenerate-lessons`, undefined, validateTrainingClass)
  }
}

import type { Attendance, LeaveRecord } from '@/models'
import { ApiError, apiClient } from './api-client'

type CheckInPayload = {
  lessonId: string
  actualStartTime?: string | null
  actualEndTime?: string | null
  notes?: string | null
  type?: 'checkin' | 'backdated'
}

export const attendanceService = {
  async checkIn(data: CheckInPayload): Promise<Attendance> {
    try {
      return await apiClient.post('/api/attendance/check-in', data)
    } catch (error) {
      if (!(error instanceof ApiError) || !['BAD_REQUEST', 'VALIDATION_ERROR'].includes(error.code)) {
        throw error
      }
      // Some backend revisions require an explicit check-in type, while others reject it.
      // Only add a fallback type when the caller has not specified one.
      if (!data.type) {
        return apiClient.post('/api/attendance/check-in', { ...data, type: 'checkin' })
      }
      throw error
    }
  },

  async backfillCheckIn(data: CheckInPayload): Promise<Attendance> {
    try {
      return await apiClient.post('/api/lessons/backfill-check-in', { ...data, type: 'backdated' })
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      return apiClient.post('/api/attendance/check-in', { ...data, type: 'backdated' })
    }
  },

  cancelCheckIn(lessonId: string): Promise<Record<string, never>> {
    return apiClient.post(`/api/attendance/lessons/${lessonId}/cancel`)
  },

  getAttendance(query: { start?: string; end?: string; childId?: string; classId?: string; lessonId?: string }): Promise<Attendance[]> {
    return apiClient.get('/api/attendance', query)
  },

  getBackdatedAttendance(): Promise<unknown[]> {
    return apiClient.get('/api/attendance/backdated')
  },

  async requestLeave(data: { lessonId: string; reason?: string | null; scheduledDate?: string; scheduledEndDate?: string | null }): Promise<LeaveRecord> {
    try {
      return await apiClient.post(`/api/lessons/${data.lessonId}/leave`, data as Record<string, unknown>)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      return apiClient.post('/api/leaves', data as Record<string, unknown>)
    }
  },

  cancelLeave(leaveId: string): Promise<Record<string, never>> {
    return apiClient.post(`/api/leaves/${leaveId}/cancel`)
  },

  getLeaveHistory(query: { childId?: string; startDate?: string; endDate?: string }): Promise<LeaveRecord[]> {
    return apiClient.get('/api/leaves/history', query)
  }
}

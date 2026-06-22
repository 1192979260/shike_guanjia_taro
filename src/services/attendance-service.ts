import type { Attendance, LeaveRecord } from '@/models'
import { apiClient } from './api-client'

type CheckInPayload = {
  lessonId: string
  actualStartTime?: string | null
  actualEndTime?: string | null
  notes?: string | null
  type?: 'checkin' | 'backdated'
}

export const attendanceService = {
  checkIn(data: CheckInPayload): Promise<Attendance> {
    return apiClient.post('/api/attendance/check-in', data)
  },

  backfillCheckIn(data: CheckInPayload): Promise<Attendance> {
    return apiClient.post('/api/lessons/backfill-check-in', { ...data, type: 'backdated' })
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

  requestLeave(data: { lessonId: string; reason?: string | null; scheduledDate?: string; scheduledEndDate?: string | null }): Promise<LeaveRecord> {
    return apiClient.post(`/api/lessons/${data.lessonId}/leave`, data as Record<string, unknown>)
  },

  cancelLeave(leaveId: string): Promise<Record<string, never>> {
    return apiClient.post(`/api/leaves/${leaveId}/cancel`)
  },

  getLeaveHistory(query: { childId?: string; startDate?: string; endDate?: string }): Promise<LeaveRecord[]> {
    return apiClient.get('/api/leaves/history', query)
  }
}

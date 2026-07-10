import { toLocalIso } from '@/utils/date'

export type ClassStatus = 'active' | 'paused' | 'ended'
export type RecurringRuleType = 'weekly' | 'monthly' | 'custom'
export type LessonStatus = 'scheduled' | 'completed' | 'leave' | 'rescheduled' | 'cancelled' | 'postponed'
export type LessonSourceType = 'generated' | 'manual_makeup'
export type LessonAttendanceStatus = 'pending' | 'checked_in' | 'missed_needs_makeup_checkin'
export type LessonChangeStatus = 'normal' | 'leave' | 'rescheduled' | 'cancelled' | 'postponed'
export type AttendanceType = 'checkin' | 'early_attempt' | 'backdated'
export type LeaveStatus = 'approved' | 'cancelled'
export type FamilyRelation = 'mother' | 'father'
export type FamilyMemberStatus = 'pending' | 'active'
export type ThemeSkin = 'warm' | 'fresh' | 'classic'
export type ChildGender = 'male' | 'female'
export type ChildColor = `#${string}`

export interface User {
  id: string
  phone: string
  nickname?: string | null
  avatarUrl?: string | null
  relation?: FamilyRelation | null
  createdAt: string
}

export interface FamilyMember {
  id: string
  userId: string
  relation: FamilyRelation
  phone?: string
  status?: FamilyMemberStatus
  displayName?: string | null
  createdAt: string
}

export interface Family {
  id: string
  name: string
  members: FamilyMember[]
}

export interface RegisterContext {
  phone: string
  invited: boolean
  relation?: FamilyRelation
}

export interface Child {
  id: string
  name: string
  gender?: ChildGender | null
  color?: ChildColor | null
  age?: number | null
  avatarUrl?: string | null
  familyId: string
  createdAt: string
}

export interface LessonTimeSlot {
  dayOfWeek: number
  startHour: number
  startMinute: number
  endHour: number
  endMinute: number
}

export interface RecurringRule {
  type: RecurringRuleType
  daysOfWeek: number[]
  timeSlots: LessonTimeSlot[]
  weekOfMonth?: number | null
  customIntervalDays?: number | null
}

export interface TrainingClass {
  id: string
  childId: string
  familyId: string
  institutionName: string
  className: string
  courseName: string
  icon?: string | null
  teacherName?: string | null
  teacherPhone?: string | null
  totalHours: number
  historicalUsedHours?: number | null
  usedHours: number
  remainingHours: number
  totalFee: number
  startTime: string
  endTime?: string | null
  recurringRule: RecurringRule
  status: ClassStatus
  createdAt: string
  updatedAt?: string | null
  notes?: string | null
}

export interface Lesson {
  id: string
  classId: string
  scheduledDate: string
  scheduledEndDate?: string | null
  status: LessonStatus
  sourceType?: LessonSourceType | null
  attendanceStatus?: LessonAttendanceStatus | null
  changeStatus?: LessonChangeStatus | null
  actualDate?: string | null
  checkinTime?: string | null
  isMakeup?: boolean
  originLessonId?: string | null
  changeBatchId?: string | null
  notes?: string | null
  leaveReason?: string | null
}

export interface LessonChangeRecord {
  id: string
  lessonId: string
  classId: string
  childId: string
  type: 'leave' | 'reschedule' | 'cancel' | 'revoke' | 'postpone'
  source?: 'student' | 'teacher' | 'institution' | 'holiday' | 'other'
  reason?: string | null
  description?: string | null
  originalScheduledDate?: string
  originalScheduledEndDate?: string | null
  originalStartAt?: string
  originalEndAt?: string | null
  newScheduledDate?: string | null
  newScheduledEndDate?: string | null
  makeupLessonId?: string | null
  replacementLessonId?: string | null
  newLessonId?: string | null
  status: 'active' | 'revoked' | 'cancelled'
  createdAt: string
  updatedAt?: string | null
}

export interface LessonHomePayload {
  todayLessons: Lesson[]
  needsBackfillLessons: Lesson[]
}

export interface Attendance {
  id: string
  lessonId: string
  classId: string
  childId: string
  checkinTime: string
  type: AttendanceType
  notes?: string | null
  createdAt: string
}

export interface LeaveRecord {
  id: string
  lessonId: string
  classId: string
  childId: string
  requestTime: string
  status: LeaveStatus
  reason?: string | null
  makeupLessonId?: string | null
  createdAt: string
}

export interface ReminderSettings {
  enabled: boolean
  advanceMinutes: number
  includeTodayLessons: boolean
  includeMakeupLessons: boolean
  updatedAt: string
}

export interface LessonReminderSubscriptionPayload {
  templateId: string
  advanceMinutes: number
  lessonIds: string[]
  page?: string
}

export interface LessonReminderSubscriptionResult {
  subscribedLessonIds: string[]
  rejectedLessonIds?: string[]
  updatedAt: string
}

export interface MonthlyCostStatistics {
  id: string
  familyId: string
  childId?: string | null
  classId?: string | null
  year: number
  month: number
  totalAttendedLessons: number
  totalLeaveLessons: number
  totalCost: number
  calculatedAt: string
}

export interface ClassCostBreakdown {
  classId: string
  className: string
  childName: string
  attendedLessons: number
  leaveLessons: number
  cost: number
  percentage: number
}

export interface CostTrendPoint {
  year: number
  month: number
  cost: number
  lessonCount: number
}

export interface AuthPayload {
  token: string
  user: User
  family: Family
}

export interface ApiErrorShape {
  code: string
  message: string
  fields?: unknown[]
}

export const defaultReminderSettings = (): ReminderSettings => ({
  enabled: true,
  advanceMinutes: 60,
  includeTodayLessons: true,
  includeMakeupLessons: true,
  updatedAt: toLocalIso(new Date())
})

export const defaultRecurringRule = (): RecurringRule => ({
  type: 'weekly',
  daysOfWeek: [1],
  timeSlots: [
    {
      dayOfWeek: 1,
      startHour: 9,
      startMinute: 0,
      endHour: 10,
      endMinute: 0
    }
  ],
  weekOfMonth: 1,
  customIntervalDays: null
})

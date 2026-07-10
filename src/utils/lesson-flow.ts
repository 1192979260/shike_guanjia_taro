import type { Lesson, LessonAttendanceStatus, LessonChangeStatus } from '@/models'
import { toTimestamp } from './date'

export const lessonAttendanceStatus = (lesson: Lesson): LessonAttendanceStatus => {
  if (lesson.attendanceStatus) return lesson.attendanceStatus
  if (lesson.status === 'completed' || lesson.checkinTime || lesson.actualDate) return 'checked_in'
  const changeStatus = lessonChangeStatus(lesson)
  if (changeStatus === 'leave' || changeStatus === 'cancelled' || changeStatus === 'postponed') return 'pending'
  const endTime = toTimestamp(lesson.scheduledEndDate ?? lesson.scheduledDate)
  return endTime < Date.now() ? 'missed_needs_makeup_checkin' : 'pending'
}

export const lessonChangeStatus = (lesson: Lesson): LessonChangeStatus => {
  if (lesson.changeStatus) return lesson.changeStatus
  if (lesson.status === 'leave') return 'leave'
  if (lesson.status === 'rescheduled') return 'rescheduled'
  if (lesson.status === 'cancelled') return 'cancelled'
  if (lesson.status === 'postponed') return 'postponed'
  return 'normal'
}

export const isLessonCheckedIn = (lesson: Lesson): boolean =>
  lessonAttendanceStatus(lesson) === 'checked_in'

export const isLessonCancelled = (lesson: Lesson): boolean =>
  lessonChangeStatus(lesson) === 'cancelled'

export const isLessonOnLeave = (lesson: Lesson): boolean =>
  lessonChangeStatus(lesson) === 'leave'

export const isLessonRescheduled = (lesson: Lesson): boolean =>
  lessonChangeStatus(lesson) === 'rescheduled'

export const isLessonPostponed = (lesson: Lesson): boolean =>
  lessonChangeStatus(lesson) === 'postponed'

export const isLessonActionable = (lesson: Lesson): boolean =>
  !isLessonCheckedIn(lesson) && !isLessonCancelled(lesson) && !isLessonOnLeave(lesson) && !isLessonRescheduled(lesson) && !isLessonPostponed(lesson)

export const needsLessonBackfill = (lesson: Lesson, now = Date.now()): boolean => {
  if (!isLessonActionable(lesson)) return false
  const endTime = toTimestamp(lesson.scheduledEndDate ?? lesson.scheduledDate)
  return endTime < now
}

export const isLessonToday = (lesson: Lesson, now = new Date()): boolean => {
  const lessonDate = new Date(toTimestamp(lesson.scheduledDate))
  return lessonDate.getFullYear() === now.getFullYear()
    && lessonDate.getMonth() === now.getMonth()
    && lessonDate.getDate() === now.getDate()
}

export const isLessonUpcomingWithin = (lesson: Lesson, days: number, now = new Date()): boolean => {
  if (!isLessonActionable(lesson)) return false
  const lessonTime = toTimestamp(lesson.scheduledDate)
  const windowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  windowStart.setDate(windowStart.getDate() + 1)
  const windowEnd = new Date(windowStart)
  windowEnd.setDate(windowEnd.getDate() + days)
  return lessonTime >= windowStart.getTime() && lessonTime < windowEnd.getTime()
}

export const lessonDisplayStatus = (lesson: Lesson): string => {
  if (isLessonCheckedIn(lesson)) return '已打卡'
  if (isLessonOnLeave(lesson)) return '已请假'
  if (isLessonCancelled(lesson)) return '已取消'
  if (isLessonPostponed(lesson)) return '已顺延'
  if (needsLessonBackfill(lesson)) return '待补打卡'
  if (isLessonRescheduled(lesson)) return '已调课'
  return '待上课'
}

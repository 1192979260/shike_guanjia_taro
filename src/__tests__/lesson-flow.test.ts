import { describe, expect, it } from 'vitest'
import type { Lesson } from '@/models'
import { isLessonActionable, isLessonUpcomingWithin, lessonAttendanceStatus, lessonChangeStatus, lessonDisplayStatus, needsLessonBackfill } from '@/utils/lesson-flow'
import { lessonChangeTypeText } from '@/utils/lesson-change'
import { parseLocalDateTime, toLocalIso } from '@/utils/date'

const now = new Date(2026, 5, 17, 10, 0, 0)

const makeLesson = (overrides: Partial<Lesson> = {}): Lesson => ({
  id: 'lesson-1',
  classId: 'class-1',
  scheduledDate: toLocalIso(new Date(2026, 5, 17, 9, 0, 0)),
  scheduledEndDate: toLocalIso(new Date(2026, 5, 17, 10, 0, 0)),
  status: 'scheduled',
  ...overrides
})

describe('lesson flow helpers', () => {
  it('marks overdue unchecked lessons as needing backfill', () => {
    const lesson = makeLesson({
      scheduledDate: toLocalIso(new Date(2020, 5, 17, 7, 0, 0)),
      scheduledEndDate: toLocalIso(new Date(2020, 5, 17, 8, 0, 0))
    })

    expect(lessonAttendanceStatus(lesson)).toBe('missed_needs_makeup_checkin')
    expect(needsLessonBackfill(lesson, now.getTime())).toBe(true)
    expect(lessonDisplayStatus(lesson)).toBe('待补打卡')
  })

  it('treats leave lessons as non-actionable and non-deducting', () => {
    const lesson = makeLesson({
      status: 'leave'
    })

    expect(lessonChangeStatus(lesson)).toBe('leave')
    expect(isLessonActionable(lesson)).toBe(false)
    expect(needsLessonBackfill(lesson, now.getTime())).toBe(false)
  })

  it('labels checked-in lessons as checked in', () => {
    const lesson = makeLesson({
      status: 'completed',
      attendanceStatus: 'checked_in'
    })

    expect(lessonAttendanceStatus(lesson)).toBe('checked_in')
    expect(isLessonActionable(lesson)).toBe(false)
    expect(lessonDisplayStatus(lesson)).toBe('已打卡')
  })

  it('treats rescheduled source lessons as non-actionable', () => {
    const lesson = makeLesson({
      status: 'rescheduled'
    })

    expect(lessonChangeStatus(lesson)).toBe('rescheduled')
    expect(isLessonActionable(lesson)).toBe(false)
    expect(needsLessonBackfill(lesson, now.getTime())).toBe(false)
  })

  it('treats postponed lessons as non-actionable and non-deducting', () => {
    const lesson = makeLesson({
      status: 'postponed'
    })

    expect(lessonChangeStatus(lesson)).toBe('postponed')
    expect(lessonAttendanceStatus(lesson)).toBe('pending')
    expect(isLessonActionable(lesson)).toBe(false)
    expect(needsLessonBackfill(lesson, now.getTime())).toBe(false)
    expect(lessonDisplayStatus(lesson)).toBe('已顺延')
    expect(lessonChangeTypeText(lesson.status, 'postpone')).toBe('课时顺延')
  })

  it('only includes future actionable lessons in the upcoming window', () => {
    const lesson = makeLesson({
      scheduledDate: toLocalIso(new Date(2026, 5, 18, 9, 0, 0)),
      scheduledEndDate: toLocalIso(new Date(2026, 5, 18, 10, 0, 0))
    })

    expect(isLessonUpcomingWithin(lesson, 3, now)).toBe(true)
    expect(isLessonUpcomingWithin(makeLesson({ status: 'cancelled' }), 3, now)).toBe(false)
    expect(isLessonUpcomingWithin(makeLesson({ status: 'postponed' }), 3, now)).toBe(false)
  })

  it('roundtrips local lesson strings without shifting the wall clock time', () => {
    const localLessonTime = new Date(2026, 5, 18, 17, 30, 0)

    expect(parseLocalDateTime(toLocalIso(localLessonTime)).getTime()).toBe(localLessonTime.getTime())
  })

  it('treats timezone-tagged lesson timestamps as local wall clock times', () => {
    const lessonTime = parseLocalDateTime('2026-06-18T17:30:00.000Z')

    expect(lessonTime.getFullYear()).toBe(2026)
    expect(lessonTime.getMonth()).toBe(5)
    expect(lessonTime.getDate()).toBe(18)
    expect(lessonTime.getHours()).toBe(17)
    expect(lessonTime.getMinutes()).toBe(30)
  })

})

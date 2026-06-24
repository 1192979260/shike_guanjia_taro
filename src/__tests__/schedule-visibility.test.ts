import { describe, expect, it } from 'vitest'
import type { Child, ClassStatus, Lesson, TrainingClass } from '@/models'
import { filterScheduleLessons, isLessonVisibleInSchedule, scheduleChildMarkersForDay } from '@/utils/schedule-visibility'
import { toLocalIso } from '@/utils/date'

const makeClass = (overrides: Partial<TrainingClass> = {}): TrainingClass => ({
  id: 'class-1',
  childId: 'child-1',
  familyId: 'family-1',
  institutionName: '机构',
  className: '基础班',
  courseName: '美术',
  totalHours: 20,
  usedHours: 4,
  remainingHours: 16,
  totalFee: 2000,
  startTime: toLocalIso(new Date(2026, 5, 1, 9, 0, 0)),
  recurringRule: {
    type: 'weekly',
    daysOfWeek: [4],
    timeSlots: [{ dayOfWeek: 4, startHour: 9, startMinute: 0, endHour: 10, endMinute: 0 }]
  },
  status: 'active',
  createdAt: toLocalIso(new Date(2026, 4, 1, 9, 0, 0)),
  ...overrides
})

const makeLesson = (overrides: Partial<Lesson> = {}): Lesson => ({
  id: 'lesson-1',
  classId: 'class-1',
  scheduledDate: toLocalIso(new Date(2026, 5, 25, 9, 0, 0)),
  scheduledEndDate: toLocalIso(new Date(2026, 5, 25, 10, 0, 0)),
  status: 'scheduled',
  ...overrides
})

const makeChild = (overrides: Partial<Child> = {}): Child => ({
  id: 'child-1',
  name: '小朋友',
  familyId: 'family-1',
  createdAt: toLocalIso(new Date(2026, 4, 1, 9, 0, 0)),
  ...overrides
})

describe('schedule visibility helpers', () => {
  it.each<ClassStatus>(['paused', 'ended'])('hides lessons for %s classes from schedule views', (status) => {
    expect(isLessonVisibleInSchedule(makeLesson(), [makeClass({ status })])).toBe(false)
  })

  it('shows lessons only for active classes matching the selected child', () => {
    const lesson = makeLesson()

    expect(isLessonVisibleInSchedule(lesson, [makeClass({ status: 'active' })])).toBe(true)
    expect(isLessonVisibleInSchedule(lesson, [makeClass({ childId: 'child-2' })], 'child-1')).toBe(false)
    expect(isLessonVisibleInSchedule(lesson, [makeClass({ childId: 'child-1' })], 'child-1')).toBe(true)
  })

  it('filters paused class lessons out of upcoming views', () => {
    const activeLesson = makeLesson({ id: 'active-lesson', classId: 'active-class' })
    const pausedLesson = makeLesson({ id: 'paused-lesson', classId: 'paused-class' })
    const classes = [
      makeClass({ id: 'active-class', status: 'active' }),
      makeClass({ id: 'paused-class', status: 'paused' })
    ]

    expect(filterScheduleLessons([activeLesson, pausedLesson], classes).map((lesson) => lesson.id)).toEqual(['active-lesson'])
  })

  it('omits paused class lessons from schedule date markers', () => {
    const day = new Date(2026, 5, 25)
    const activeLesson = makeLesson({ id: 'active-lesson', classId: 'active-class' })
    const pausedLesson = makeLesson({ id: 'paused-lesson', classId: 'paused-class' })
    const classes = [
      makeClass({ id: 'active-class', childId: 'active-child', status: 'active' }),
      makeClass({ id: 'paused-class', childId: 'paused-child', status: 'paused' })
    ]
    const children = [
      makeChild({ id: 'active-child' }),
      makeChild({ id: 'paused-child' })
    ]

    expect(scheduleChildMarkersForDay(day, [activeLesson, pausedLesson], classes, children).map((marker) => marker.childId)).toEqual(['active-child'])
  })
})

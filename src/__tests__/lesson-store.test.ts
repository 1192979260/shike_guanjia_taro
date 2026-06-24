import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Lesson } from '@/models'
import { useLessonStore } from '@/store/lesson-store'

const lessonServiceMocks = vi.hoisted(() => ({
  getUpcomingLessons: vi.fn()
}))

vi.mock('@/services/lesson-service', () => ({
  lessonService: {
    getUpcomingLessons: lessonServiceMocks.getUpcomingLessons
  }
}))

vi.mock('@/services/attendance-service', () => ({
  attendanceService: {}
}))

const makeLesson = (overrides: Partial<Lesson> = {}): Lesson => ({
  id: 'lesson-1',
  classId: 'class-1',
  scheduledDate: '2026-06-25T09:00:00.000',
  scheduledEndDate: '2026-06-25T10:00:00.000',
  status: 'scheduled',
  ...overrides
})

describe('lesson store', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 5, 24, 10, 0, 0))
    lessonServiceMocks.getUpcomingLessons.mockReset()
    useLessonStore.setState({
      lessons: [],
      todayLessons: [],
      needsBackfillLessons: [],
      upcomingLessons: [],
      isLoading: false,
      error: undefined
    })
  })

  it('replaces stale upcoming lessons when the server returns an empty window', async () => {
    useLessonStore.getState().upsertLesson(makeLesson())
    lessonServiceMocks.getUpcomingLessons.mockResolvedValueOnce([])

    await useLessonStore.getState().loadUpcomingLessons(3)

    expect(useLessonStore.getState().lessons).toEqual([])
    expect(useLessonStore.getState().upcomingLessons).toEqual([])
  })

  it('removes local lesson views for a deleted class', () => {
    const keptLesson = makeLesson({ id: 'lesson-2', classId: 'class-2' })
    useLessonStore.getState().upsertLesson(makeLesson())
    useLessonStore.getState().upsertLesson(keptLesson)

    useLessonStore.getState().removeClassLessons('class-1')

    expect(useLessonStore.getState().lessons.map((lesson) => lesson.id)).toEqual(['lesson-2'])
    expect(useLessonStore.getState().upcomingLessons.map((lesson) => lesson.id)).toEqual(['lesson-2'])
  })
})

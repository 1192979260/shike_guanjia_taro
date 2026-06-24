import type { Child, Lesson, TrainingClass } from '@/models'
import { childMarkerColor } from './child-theme'
import { toTimestamp } from './date'

export const isClassSchedulable = (cls: TrainingClass | undefined): cls is TrainingClass =>
  cls?.status === 'active'

export const lessonClass = (lesson: Lesson, classes: TrainingClass[]): TrainingClass | undefined =>
  classes.find((item) => item.id === lesson.classId)

export const isLessonVisibleInSchedule = (lesson: Lesson, classes: TrainingClass[], selectedChildId?: string): boolean => {
  const cls = lessonClass(lesson, classes)
  if (!isClassSchedulable(cls)) return false
  if (selectedChildId && cls.childId !== selectedChildId) return false
  return true
}

export const filterScheduleLessons = (lessons: Lesson[], classes: TrainingClass[], selectedChildId?: string): Lesson[] =>
  lessons.filter((lesson) => isLessonVisibleInSchedule(lesson, classes, selectedChildId))

export const scheduleChildMarkersForDay = (
  day: Date,
  lessons: Lesson[],
  classes: TrainingClass[],
  children: Child[],
  selectedChildId?: string
): Array<{ childId: string; color: string }> => {
  const markers: Array<{ childId: string; color: string }> = []
  lessons.forEach((lesson) => {
    if (!isSameLocalDay(lesson.scheduledDate, day)) return
    if (!isLessonVisibleInSchedule(lesson, classes, selectedChildId)) return
    const cls = lessonClass(lesson, classes)
    if (!cls || markers.some((item) => item.childId === cls.childId)) return
    const child = children.find((item) => item.id === cls.childId)
    markers.push({ childId: cls.childId, color: childMarkerColor(child) })
  })
  return markers.slice(0, 4)
}

const isSameLocalDay = (value: string, day: Date): boolean => {
  const date = new Date(toTimestamp(value))
  return date.getFullYear() === day.getFullYear()
    && date.getMonth() === day.getMonth()
    && date.getDate() === day.getDate()
}

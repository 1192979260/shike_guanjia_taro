import type { LessonChangeRecord, LessonStatus } from '@/models'

const changeNotePrefix = 'lesson-change:'

export interface LessonChangeMeta {
  type: 'leave' | 'reschedule' | 'postpone'
  reason: string
  description?: string
  originalScheduledDate: string
  originalScheduledEndDate?: string | null
  newScheduledDate: string
  newScheduledEndDate?: string | null
  makeupLessonId?: string
}

export const encodeLessonChangeNote = (meta: LessonChangeMeta) => `${changeNotePrefix}${JSON.stringify(meta)}`

export const parseLessonChangeNote = (value?: string | null): LessonChangeMeta | undefined => {
  if (!value?.startsWith(changeNotePrefix)) return undefined
  try {
    return JSON.parse(value.slice(changeNotePrefix.length)) as LessonChangeMeta
  } catch {
    return undefined
  }
}

export const lessonChangeTypeText = (status: LessonStatus, type?: LessonChangeMeta['type']) => {
  if (type === 'leave' || status === 'leave') return '孩子请假'
  if (type === 'reschedule' || status === 'rescheduled') return '临时调课'
  if (type === 'postpone' || status === 'postponed') return '课时顺延'
  if (status === 'cancelled') return '已取消'
  return '课次变更'
}

export const lessonChangeOriginalDate = (record: LessonChangeRecord): string =>
  record.originalScheduledDate ?? record.originalStartAt ?? ''

export const lessonChangeOriginalEndDate = (record: LessonChangeRecord): string | null | undefined =>
  record.originalScheduledEndDate ?? record.originalEndAt

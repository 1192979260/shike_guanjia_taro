import type { ClassStatus, LessonStatus, ThemeSkin } from '@/models'

export const money = (value?: number | null): string => `¥${(value ?? 0).toFixed(2)}`

export const percent = (used: number, total: number): number => {
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((used / total) * 100)))
}

export const lessonStatusText = (status: LessonStatus): string => {
  const map: Record<LessonStatus, string> = {
    scheduled: '待上课',
    completed: '已打卡',
    leave: '已请假',
    rescheduled: '已调课',
    cancelled: '已取消',
    postponed: '已顺延'
  }
  return map[status]
}

export const classStatusText = (status: ClassStatus): string => {
  const map: Record<ClassStatus, string> = {
    active: '进行中',
    paused: '已暂停',
    ended: '已结束'
  }
  return map[status]
}

export const themeSkinLabel = (skin: ThemeSkin): string => {
  const map: Record<ThemeSkin, string> = {
    warm: '暖色贴纸',
    fresh: '清新浅色',
    classic: '经典稳重'
  }
  return map[skin]
}

export const relationLabel = (relation: 'mother' | 'father'): string =>
  relation === 'father' ? '爸爸' : '妈妈'

export const firstLetter = (name: string): string => name.trim().slice(0, 1) || '宝'

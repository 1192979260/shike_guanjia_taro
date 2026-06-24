import type { CSSProperties } from 'react'

export const DEFAULT_CLASS_ICON = 'book-open'

export const CLASS_ICON_OPTIONS = [
  { label: '艺术', value: 'palette', tint: '#FFE8EC', color: '#9D3F51' },
  { label: '音乐', value: 'music', tint: '#E8F1FF', color: '#3F6FA8' },
  { label: '舞蹈', value: 'footprints', tint: '#F5E8FF', color: '#8A5A9D' },
  { label: '编程', value: 'bot', tint: '#E8FFF2', color: '#4D7F62' },
  { label: '体育', value: 'dumbbell', tint: '#FFF5E8', color: '#A86A2D' },
  { label: '游泳', value: 'waves', tint: '#E8FBFF', color: '#3B7C8A' },
  { label: '英语', value: 'languages', tint: '#FFFCE8', color: '#8A741F' },
  { label: '数学', value: 'calculator', tint: '#FCE8FF', color: '#9A4C77' },
  { label: '武术', value: 'activity', tint: '#FFECE8', color: '#9A4E35' },
  { label: '乐高', value: 'blocks', tint: '#EAF0FF', color: '#5367A0' },
  { label: '戏剧', value: 'theater', tint: '#F4E8F0', color: '#8A4F6A' },
  { label: '科学', value: 'brain', tint: '#E8F7F0', color: '#4F7A67' },
  { label: '围棋', value: 'circle-dot', tint: '#EFEDEA', color: '#6B5D4C' },
  { label: '象棋', value: 'puzzle', tint: '#FFF1E1', color: '#996437' },
  { label: '写作', value: 'pen-line', tint: '#EEF0E4', color: '#66724F' },
  { label: '阅读', value: 'book-open', tint: '#EAF2E8', color: '#5E754F' }
] as const

export type ClassIconName = (typeof CLASS_ICON_OPTIONS)[number]['value']

export function classIconName(value?: string | null): ClassIconName {
  return CLASS_ICON_OPTIONS.some((item) => item.value === value) ? value as ClassIconName : DEFAULT_CLASS_ICON
}

export function classIconLabel(value?: string | null): string {
  return CLASS_ICON_OPTIONS.find((item) => item.value === classIconName(value))?.label ?? '阅读'
}

export function classIconPickerStyle(iconName: string): CSSProperties {
  const icon = CLASS_ICON_OPTIONS.find((item) => item.value === classIconName(iconName)) ?? CLASS_ICON_OPTIONS[CLASS_ICON_OPTIONS.length - 1]
  return {
    '--class-icon-tint': icon.tint,
    '--class-icon-color': icon.color
  } as CSSProperties
}

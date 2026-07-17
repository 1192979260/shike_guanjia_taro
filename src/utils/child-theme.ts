import type { CSSProperties } from 'react'
import type { Child, ChildColor } from '@/models'

export const CHILD_COLOR_OPTIONS = ['#BE6B45', '#C49A42', '#91A185', '#6F7F62', '#9B8170', '#8A7A68'] as const satisfies readonly ChildColor[]
export const DEFAULT_CHILD_COLOR = CHILD_COLOR_OPTIONS[0]

type ChildThemeColor = (typeof CHILD_COLOR_OPTIONS)[number]

interface ChildCardTheme {
  main: string
  tint: string
  soft: string
  border: string
  text: string
  shadow: string
}

const CHILD_CARD_THEME_MAP: Record<ChildThemeColor, ChildCardTheme> = {
  '#BE6B45': {
    main: '#BE6B45',
    tint: '#E9C2AC',
    soft: '#F9E9DD',
    border: '#D18A66',
    text: '#713A25',
    shadow: 'rgba(89, 49, 29, 0.16)'
  },
  '#C49A42': {
    main: '#C49A42',
    tint: '#EAD8A9',
    soft: '#F8EFD8',
    border: '#D7B466',
    text: '#684C18',
    shadow: 'rgba(94, 68, 22, 0.15)'
  },
  '#91A185': {
    main: '#91A185',
    tint: '#D8DFCF',
    soft: '#EDF1E9',
    border: '#ADB9A2',
    text: '#46553F',
    shadow: 'rgba(61, 78, 55, 0.15)'
  },
  '#6F7F62': {
    main: '#6F7F62',
    tint: '#CDD6C5',
    soft: '#E8EEE3',
    border: '#99A88D',
    text: '#3D4935',
    shadow: 'rgba(54, 68, 47, 0.15)'
  },
  '#9B8170': {
    main: '#9B8170',
    tint: '#DDCFC5',
    soft: '#F1E9E3',
    border: '#B8A08F',
    text: '#574239',
    shadow: 'rgba(80, 60, 50, 0.15)'
  },
  '#8A7A68': {
    main: '#8A7A68',
    tint: '#D8CCBD',
    soft: '#EFE7DB',
    border: '#AA9985',
    text: '#504238',
    shadow: 'rgba(72, 59, 47, 0.15)'
  }
}

function isChildThemeColor(value: ChildColor | null | undefined): value is ChildThemeColor {
  return (CHILD_COLOR_OPTIONS as readonly string[]).includes(value ?? '')
}

export function childMarkerColor(child: Child | undefined): ChildThemeColor {
  return isChildThemeColor(child?.color) ? child.color : DEFAULT_CHILD_COLOR
}

export function childClassCardThemeStyle(child: Child | undefined): CSSProperties {
  const theme = CHILD_CARD_THEME_MAP[childMarkerColor(child)]
  return {
    '--class-theme-main': theme.main,
    '--class-theme-tint': theme.tint,
    '--class-theme-soft': theme.soft,
    '--class-theme-border': theme.border,
    '--class-theme-text': theme.text,
    '--class-theme-shadow': theme.shadow
  } as CSSProperties
}

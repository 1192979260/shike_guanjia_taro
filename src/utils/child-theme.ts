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
    tint: '#F4D4C4',
    soft: '#FBEEE8',
    border: '#DFA083',
    text: '#71351F',
    shadow: 'rgba(190, 107, 69, 0.16)'
  },
  '#C49A42': {
    main: '#C49A42',
    tint: '#F3E0AE',
    soft: '#FBF3DA',
    border: '#E0BF68',
    text: '#6F4E12',
    shadow: 'rgba(196, 154, 66, 0.16)'
  },
  '#91A185': {
    main: '#91A185',
    tint: '#DCE4D6',
    soft: '#F0F4ED',
    border: '#B6C3AD',
    text: '#4B5E43',
    shadow: 'rgba(145, 161, 133, 0.18)'
  },
  '#6F7F62': {
    main: '#6F7F62',
    tint: '#D5DECD',
    soft: '#EDF2E8',
    border: '#A5B49A',
    text: '#3F4D36',
    shadow: 'rgba(111, 127, 98, 0.18)'
  },
  '#9B8170': {
    main: '#9B8170',
    tint: '#E2D3C9',
    soft: '#F4EDE8',
    border: '#C3A998',
    text: '#604736',
    shadow: 'rgba(155, 129, 112, 0.16)'
  },
  '#8A7A68': {
    main: '#8A7A68',
    tint: '#DCD2C4',
    soft: '#F1ECE4',
    border: '#BBAA96',
    text: '#554636',
    shadow: 'rgba(138, 122, 104, 0.16)'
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

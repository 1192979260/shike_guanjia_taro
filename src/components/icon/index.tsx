import { Text } from '@tarojs/components'
import './style.scss'

const glyphMap = require('./lucide-glyphs.json') as Record<string, number>

export type LucideIconName = keyof typeof glyphMap

export function Icon({
  name,
  size = 18,
  className = '',
  color
}: {
  name: string
  size?: number
  className?: string
  color?: string
}) {
  const codePoint = glyphMap[name]
  if (!codePoint) return null

  return (
    <Text
      className={`lucide-icon ${className}`.trim()}
      style={{
        fontSize: `${size}px`,
        ...(color ? { color } : {})
      }}
    >
      {String.fromCodePoint(codePoint)}
    </Text>
  )
}

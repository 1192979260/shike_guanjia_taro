import { PropsWithChildren } from 'react'
import Taro from '@tarojs/taro'
import { Button, Text, View } from '@tarojs/components'
import type { Child, TrainingClass } from '@/models'
import { firstLetter, money, percent } from '@/utils/format'
import { useCustomNavTop } from './custom-nav'
import { Icon } from './icon'
import './style.scss'

export function PageShell({
  children,
  title,
  subtitle,
  actions,
  style,
  className = '',
  titlePrefix,
  customNavbar,
  subtitleProminent,
  onBack
}: PropsWithChildren<{ title?: string; subtitle?: string; actions?: React.ReactNode; style?: React.CSSProperties; className?: string; titlePrefix?: React.ReactNode; customNavbar?: boolean; subtitleProminent?: boolean; onBack?: () => void }>) {
  const customNavTop = useCustomNavTop()
  const shellStyle = customNavbar
    ? { '--custom-nav-top': `${customNavTop}px`, '--custom-nav-top-negative': `-${customNavTop}px`, paddingTop: `${customNavTop + 22}px`, ...style } as React.CSSProperties
    : style
  const handleBack = onBack ?? (() => Taro.navigateBack())

  return (
    <View className={`page-shell ${className}`.trim()} style={shellStyle}>
      {(title || subtitle || actions) && (
        <View className={`page-header ${customNavbar ? 'page-header-custom' : ''} ${subtitleProminent ? 'page-header-kicker' : ''}`}>
          {customNavbar && (
            <View className='page-back-button' onClick={handleBack}>
              <Icon name='arrow-left' size={24} />
            </View>
          )}
          <View className={`page-heading ${titlePrefix ? 'page-heading-with-prefix' : ''}`}>
            {titlePrefix}
            <View>
              {title && <Text className={`page-title ${subtitleProminent ? 'page-title-kicker' : ''}`}>{title}</Text>}
              {subtitle && <Text className={`page-subtitle ${subtitleProminent ? 'page-subtitle-prominent' : ''}`}>{subtitle}</Text>}
            </View>
          </View>
          {actions}
        </View>
      )}
      {children}
    </View>
  )
}

export function StickerCard({
  children,
  className = '',
  style,
  onClick
}: PropsWithChildren<{ className?: string; style?: React.CSSProperties; onClick?: () => void }>) {
  return <View className={`sticker-card ${onClick ? 'sticker-card-interactive' : ''} ${className}`.trim()} style={style} onClick={onClick}>{children}</View>
}

export function SectionTitle({ title, note }: { title: string; note?: string }) {
  return (
    <View className='section-title'>
      <Text>{title}</Text>
      {note && <Text className='section-note'>{note}</Text>}
    </View>
  )
}

export function ChildAvatar({ child, name, size = 'md' }: { child?: Child; name?: string; size?: 'sm' | 'md' | 'lg' }) {
  const displayName = child?.name ?? name ?? '宝贝'
  return <View className={`child-avatar child-avatar-${size}`}>{firstLetter(displayName)}</View>
}

export function SoftChip({ label, active, onClick }: { label: string; active?: boolean; onClick?: () => void }) {
  return (
    <View className={`soft-chip ${active ? 'soft-chip-active' : ''}`} onClick={onClick}>
      {label}
    </View>
  )
}

export function RouteLoading({ text = '正在加载' }: { text?: string }) {
  return (
    <View className='route-loading'>
      <View className='route-loading-spinner' />
      <Text className='route-loading-text'>{text}</Text>
    </View>
  )
}

export function OrganicProgressBar({
  value,
  fillColor,
  trackColor,
  height
}: {
  value: number
  fillColor?: string
  trackColor?: string
  height?: number
}) {
  const normalized = Math.min(100, Math.max(0, value))
  const sizeStyle = height ? { height: `${height}px` } : undefined
  return (
    <View className='organic-progress' style={{ ...sizeStyle, ...(trackColor ? { background: trackColor } : {}) }}>
      <View
        className='organic-progress-fill'
        style={{ ...sizeStyle, width: `${normalized}%`, ...(fillColor ? { background: fillColor } : {}) }}
      />
    </View>
  )
}

export function ClassCard({ cls, childName, onClick }: { cls: TrainingClass; childName?: string; onClick?: () => void }) {
  const usedPercent = percent(cls.usedHours, cls.totalHours)
  const perLesson = cls.totalHours > 0 ? cls.totalFee / cls.totalHours : 0
  return (
    <StickerCard className='class-card'>
      <View onClick={onClick}>
        <View className='card-row'>
          <View>
            <Text className='card-title'>{cls.courseName}</Text>
            <Text className='card-subtitle'>{cls.institutionName}</Text>
          </View>
          <Text className={`status status-${cls.status}`}>{cls.status === 'active' ? '进行中' : cls.status === 'paused' ? '已暂停' : '已结束'}</Text>
        </View>
        {childName && <Text className='card-subtitle'>宝贝：{childName}</Text>}
        <OrganicProgressBar value={usedPercent} />
        <View className='metric-grid'>
          <View><Text className='metric-value'>{cls.usedHours}/{cls.totalHours}</Text><Text className='metric-label'>课程进度</Text></View>
          <View><Text className='metric-value'>{cls.remainingHours}</Text><Text className='metric-label'>剩余课时</Text></View>
          <View><Text className='metric-value'>{money(perLesson)}</Text><Text className='metric-label'>单课价格</Text></View>
          <View><Text className='metric-value'>{money(cls.totalFee)}</Text><Text className='metric-label'>总费用</Text></View>
        </View>
      </View>
    </StickerCard>
  )
}

export function EmptyState({ text, actionText, onAction }: { text: string; actionText?: string; onAction?: () => void }) {
  return (
    <StickerCard className='empty-state'>
      <Text>{text}</Text>
      {actionText && <Button className='small-button' onClick={onAction}>{actionText}</Button>}
    </StickerCard>
  )
}

export function LoadingView() {
  return <View className='state-view'>加载中...</View>
}

export function ErrorView({ text }: { text?: string }) {
  if (!text) return null
  return <View className='error-view'>{text}</View>
}

export function FieldLabel({ label }: { label: string }) {
  return <Text className='field-label'>{label}</Text>
}

export { Icon }
export { useCustomNavClearance, useCustomNavTop } from './custom-nav'
export { DatePickerModal, TimePickerModal } from './schedule-pickers'

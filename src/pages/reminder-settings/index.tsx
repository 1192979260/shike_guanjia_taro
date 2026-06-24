import { useEffect, useMemo } from 'react'
import Taro from '@tarojs/taro'
import { Button, Picker, Switch, Text, View } from '@tarojs/components'
import { ErrorView, Icon, PageShell, StickerCard } from '@/components'
import { useLessonStore } from '@/store/lesson-store'
import { useReminderStore } from '@/store/reminder-store'
import { endOfDay, startOfToday, toTimestamp } from '@/utils/date'
import { isLessonActionable } from '@/utils/lesson-flow'
import './index.scss'

const advanceOptions = [15, 30, 60, 120, 1440]

export default function ReminderSettingsPage() {
  const init = useReminderStore((state) => state.init)
  const syncFromServer = useReminderStore((state) => state.syncFromServer)
  const settings = useReminderStore((state) => state.settings)
  const updateSettings = useReminderStore((state) => state.updateSettings)
  const subscribeLessonReminders = useReminderStore((state) => state.subscribeLessonReminders)
  const error = useReminderStore((state) => state.error)
  const isSaving = useReminderStore((state) => state.isSaving)
  const isSubscribing = useReminderStore((state) => state.isSubscribing)
  const subscribedLessonIds = useReminderStore((state) => state.subscribedLessonIds)
  const lessons = useLessonStore((state) => state.lessons)
  const loadLessons = useLessonStore((state) => state.loadLessons)

  useEffect(() => {
    init()
    syncFromServer()
    loadLessons()
  }, [init, syncFromServer, loadLessons])

  const subscribableLessons = useMemo(() => {
    const now = Date.now()
    const todayEnd = endOfDay(startOfToday()).getTime()
    return lessons.filter((lesson) => {
      const scheduledTime = toTimestamp(lesson.scheduledDate)
      if (!isLessonActionable(lesson)) return false
      if (scheduledTime < now) return false
      if (!settings.includeTodayLessons && scheduledTime <= todayEnd) return false
      if (!settings.includeMakeupLessons && lesson.isMakeup) return false
      return true
    }).sort((a, b) => toTimestamp(a.scheduledDate) - toTimestamp(b.scheduledDate))
  }, [lessons, settings.includeMakeupLessons, settings.includeTodayLessons])
  const nearestLesson = subscribableLessons[0]

  const handleSubscribe = async () => {
    const ok = await subscribeLessonReminders(subscribableLessons)
    if (ok) Taro.showToast({ title: '已开启微信提醒', icon: 'none' })
  }

  return (
    <PageShell title='上课提醒设置' subtitle='通过微信订阅消息提醒上课' customNavbar className='reminder-settings-page'>
      <ErrorView text={error} />
      <StickerCard className='share-card form-section form-section-reminder'>
        <SectionHeader icon='bell-ring' title='提醒偏好' />
        <View className='setting-row'><Text>启用提醒</Text><Switch checked={settings.enabled} color='#C66B3D' onChange={(event) => updateSettings({ ...settings, enabled: event.detail.value })} /></View>
        <Picker mode='selector' range={advanceOptions.map((item) => item === 1440 ? '1 天' : `${item} 分钟`)} value={advanceOptions.indexOf(settings.advanceMinutes)} onChange={(event) => updateSettings({ ...settings, advanceMinutes: advanceOptions[Number(event.detail.value)] })}>
          <View className='picker-field form-field-lifted'>
            <Text className='floating-label'>提前时间</Text>
            <View className='field-icon'>
              <Icon name='clock-3' size={18} />
            </View>
            <Text>{settings.advanceMinutes === 1440 ? '1 天' : `${settings.advanceMinutes} 分钟`}</Text>
            <Icon name='chevron-down' size={16} className='select-arrow' />
          </View>
        </Picker>
        <View className='setting-row'><Text>包含今日课程</Text><Switch checked={settings.includeTodayLessons} color='#C66B3D' onChange={(event) => updateSettings({ ...settings, includeTodayLessons: event.detail.value })} /></View>
        <View className='setting-row'><Text>包含补录课程</Text><Switch checked={settings.includeMakeupLessons} color='#C66B3D' onChange={(event) => updateSettings({ ...settings, includeMakeupLessons: event.detail.value })} /></View>
        <View className='reminder-actions'>
          <Button className='save-button' loading={isSaving} onClick={() => updateSettings(settings)}>保存设置</Button>
        </View>
      </StickerCard>
      <StickerCard className='share-card form-section form-section-subscription'>
        <SectionHeader icon='message-square-heart' title='微信订阅提醒' />
        <View className='subscription-summary'>
          <Text className='subscription-title'>微信订阅提醒</Text>
          <Text className='subscription-copy'>一次授权可登记最近 1 节课提醒，当前可提醒课程 {subscribableLessons.length} 节。</Text>
          {nearestLesson && <Text className='subscription-copy'>本次将为最近一节待上课课程开启提醒。</Text>}
          {subscribedLessonIds.length > 0 && <Text className='subscription-copy'>本次已登记 {subscribedLessonIds.length} 节课。</Text>}
        </View>
        <Button className='subscribe-button reminder-primary-button' loading={isSubscribing} disabled={!settings.enabled || subscribableLessons.length === 0} onClick={handleSubscribe}>
          开启微信订阅提醒
        </Button>
      </StickerCard>
    </PageShell>
  )
}

function SectionHeader({ icon, title }: { icon: string; title: string }) {
  return (
    <View className='form-section-header'>
      <View className='sticker-icon'>
        <Icon name={icon} size={20} className='line-icon' />
      </View>
      <Text>{title}</Text>
    </View>
  )
}

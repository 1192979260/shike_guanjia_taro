import { useEffect } from 'react'
import { Button, Picker, Switch, Text, View } from '@tarojs/components'
import { ErrorView, Icon, PageShell, StickerCard } from '@/components'
import { useReminderStore } from '@/store/reminder-store'
import './index.scss'

const advanceOptions = [15, 30, 60, 120, 1440]

export default function ReminderSettingsPage() {
  const init = useReminderStore((state) => state.init)
  const syncFromServer = useReminderStore((state) => state.syncFromServer)
  const settings = useReminderStore((state) => state.settings)
  const updateSettings = useReminderStore((state) => state.updateSettings)
  const error = useReminderStore((state) => state.error)
  const isSaving = useReminderStore((state) => state.isSaving)

  useEffect(() => {
    init()
    syncFromServer()
  }, [init, syncFromServer])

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

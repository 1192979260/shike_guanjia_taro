import { useEffect } from 'react'
import Taro from '@tarojs/taro'
import { Text, View } from '@tarojs/components'
import { ErrorView, Icon, PageShell, SoftChip, StickerCard } from '@/components'
import type { ThemeSkin } from '@/models'
import { useThemeStore } from '@/store/theme-store'
import { themeSkinLabel } from '@/utils/format'
import './index.scss'

const skins: ThemeSkin[] = ['warm', 'fresh', 'classic']

const skinDescription: Record<ThemeSkin, string> = {
  warm: '偏手账与贴纸风，适合日常高频使用。',
  fresh: '更轻盈清爽，适合白天查看课表与统计。',
  classic: '更沉稳克制，适合长期记录与家庭共用。'
}

export default function ThemeSettingsPage() {
  const init = useThemeStore((state) => state.init)
  const syncFromServer = useThemeStore((state) => state.syncFromServer)
  const skin = useThemeStore((state) => state.skin)
  const setSkin = useThemeStore((state) => state.setSkin)
  const isSaving = useThemeStore((state) => state.isSaving)
  const error = useThemeStore((state) => state.error)

  useEffect(() => {
    init()
    syncFromServer()
  }, [init, syncFromServer])

  const chooseSkin = async (nextSkin: ThemeSkin) => {
    if (nextSkin === skin) return
    await setSkin(nextSkin)
    Taro.showToast({ title: '主题已更新', icon: 'none' })
  }

  return (
    <PageShell title='主题偏好' subtitle='切换你喜欢的视觉皮肤' customNavbar>
      <ErrorView text={error} />
      <StickerCard className='theme-preview-card'>
        <View className='theme-preview-head'>
          <View className='theme-preview-icon'>
            <Icon name='palette' size={22} />
          </View>
          <View>
            <Text className='theme-preview-title'>当前主题</Text>
            <Text className='theme-preview-copy'>{themeSkinLabel(skin)}</Text>
          </View>
        </View>
        <Text className='theme-preview-note'>{skinDescription[skin]}</Text>
      </StickerCard>
      <StickerCard>
        <Text className='theme-section-title'>可选皮肤</Text>
        <View className='theme-chip-row'>
          {skins.map((item) => (
            <SoftChip key={item} label={themeSkinLabel(item)} active={item === skin} onClick={() => chooseSkin(item)} />
          ))}
        </View>
        <Text className='theme-saving-note'>{isSaving ? '正在保存主题偏好...' : '主题会同步到当前账号，并在下次打开时自动恢复。'}</Text>
      </StickerCard>
    </PageShell>
  )
}

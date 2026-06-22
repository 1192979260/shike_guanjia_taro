import { useEffect } from 'react'
import Taro from '@tarojs/taro'
import { Button, Text, View } from '@tarojs/components'
import { Icon, PageShell, StickerCard } from '@/components'
import { useAuthStore } from '@/store/auth-store'
import { useChildStore } from '@/store/child-store'
import { useClassStore } from '@/store/class-store'
import { shouldOpenHomePage } from '@/utils/onboarding'
import './index.scss'

export default function OnboardingPage() {
  const setOnboardingDone = useAuthStore((state) => state.setOnboardingDone)
  const restoreSession = useAuthStore((state) => state.restoreSession)
  const isInitialized = useAuthStore((state) => state.isInitialized)
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn)

  useEffect(() => {
    restoreSession()
  }, [restoreSession])

  useEffect(() => {
    if (!isInitialized || !isLoggedIn) return
    let cancelled = false

    const syncExistingSetup = async () => {
      await Promise.all([
        useChildStore.getState().loadChildren(),
        useClassStore.getState().loadClasses()
      ])
      if (cancelled) return

      const { children } = useChildStore.getState()
      const { classes } = useClassStore.getState()
      const goHome = shouldOpenHomePage(useAuthStore.getState().onboardingDone, children.length, classes.length)
      if (!goHome) return

      if (!useAuthStore.getState().onboardingDone) {
        setOnboardingDone()
      }
      Taro.reLaunch({ url: '/pages/home/index' })
    }

    syncExistingSetup()

    return () => {
      cancelled = true
    }
  }, [isInitialized, isLoggedIn, setOnboardingDone])

  const finish = () => {
    setOnboardingDone()
    Taro.reLaunch({ url: '/pages/home/index' })
  }

  return (
    <PageShell title='课时管家' subtitle='把培训班、课时、费用和提醒放进同一本贴纸手账'>
      <StickerCard>
        <View className='onboarding-hero'><Icon name='badge-check' size={34} /></View>
        <Text className='onboarding-title'>先从添加宝贝和班级开始</Text>
        <Text className='onboarding-copy'>系统会按班级规则生成课表，打卡后自动沉淀费用统计。</Text>
        <Button className='onboarding-button' onClick={finish}>开始管理课程</Button>
      </StickerCard>
    </PageShell>
  )
}

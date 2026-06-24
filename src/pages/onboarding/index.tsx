import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { Button, Image, Text, View } from '@tarojs/components'
import { Icon, RouteLoading } from '@/components'
import { useAuthStore } from '@/store/auth-store'
import { useChildStore } from '@/store/child-store'
import { routeAfterLoginUrl } from '@/utils/onboarding'
import './index.scss'

const guide1 = require('../../assets/images/guide1.png') as string
const guide2 = require('../../assets/images/guide2.png') as string
const guide3 = require('../../assets/images/guide3.png') as string

const steps = [
  {
    title: '多娃排课不再乱',
    copy: '告别混乱的手写日程，轻松管理每个宝贝的兴趣班。一切井井有条，从这一刻开始。',
    image: guide1
  },
  {
    title: '剩余课时一眼看',
    copy: '可视化的进度条提醒，精准掌控剩余课时。再也不用翻找收据，省心就是这么简单。',
    image: guide2
  },
  {
    title: '把时间留给陪伴',
    copy: '童课管家 帮您打理琐事，您只需享受与孩子们共度的温馨时光。',
    image: guide3
  }
]

type TouchEventLike = {
  changedTouches?: Array<{ screenX?: number; clientX?: number }>
  touches?: Array<{ screenX?: number; clientX?: number }>
}

const touchPointX = (event: unknown): number => {
  const touchEvent = event as TouchEventLike
  const point = touchEvent.changedTouches?.[0] ?? touchEvent.touches?.[0]
  return point?.screenX ?? point?.clientX ?? 0
}

export default function OnboardingPage() {
  const [currentStep, setCurrentStep] = useState(0)
  const [touchStartX, setTouchStartX] = useState(0)
  const setOnboardingDone = useAuthStore((state) => state.setOnboardingDone)
  const restoreSession = useAuthStore((state) => state.restoreSession)
  const isInitialized = useAuthStore((state) => state.isInitialized)
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn)
  const isLoading = useAuthStore((state) => state.isLoading)
  const onboardingDone = useAuthStore((state) => state.onboardingDone)

  useEffect(() => {
    restoreSession()
  }, [restoreSession])

  useEffect(() => {
    if (!isInitialized || !onboardingDone) return
    if (!isLoggedIn) {
      Taro.reLaunch({ url: '/pages/login/index' })
      return
    }
    let cancelled = false

    const routeLoggedInUser = async () => {
      await useChildStore.getState().loadChildren()
      if (cancelled) return

      Taro.reLaunch({ url: routeAfterLoginUrl(useChildStore.getState().children.length) })
    }

    routeLoggedInUser()

    return () => {
      cancelled = true
    }
  }, [isInitialized, isLoggedIn, onboardingDone])

  const openLogin = () => {
    setOnboardingDone()
    Taro.reLaunch({ url: '/pages/login/index' })
  }

  const next = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep((step) => step + 1)
      return
    }
    openLogin()
  }

  const handleTouchEnd = (event: unknown) => {
    const touchEndX = touchPointX(event) || touchStartX
    const delta = touchStartX - touchEndX
    if (delta > 50 && currentStep < steps.length - 1) setCurrentStep((step) => step + 1)
    if (delta < -50 && currentStep > 0) setCurrentStep((step) => step - 1)
  }

  if (!isInitialized || isLoading || onboardingDone) {
    return <RouteLoading text='Loading' />
  }

  return (
    <View className='onboarding-page'>
      <View className='onboarding-blob onboarding-blob-primary' />
      <View className='onboarding-blob onboarding-blob-secondary' />

      <View
        className='onboarding-carousel'
        onTouchStart={(event) => setTouchStartX(touchPointX(event))}
        onTouchEnd={handleTouchEnd}
      >
        {steps.map((step, index) => {
          const stateClass = index === currentStep ? 'onboarding-step-active' : index < currentStep ? 'onboarding-step-before' : 'onboarding-step-after'

          return (
            <View key={step.title} className={`onboarding-step ${stateClass}`}>
              <View className='onboarding-art-wrap'>
                <View className='onboarding-art-card'>
                  <Image className='onboarding-art-image' src={step.image} mode='aspectFill' />
                </View>
              </View>

              <Text className='onboarding-title'>{step.title}</Text>
              <Text className='onboarding-copy'>{step.copy}</Text>
            </View>
          )
        })}
      </View>

      <View className='onboarding-controls'>
        <View className='onboarding-dots'>
          {steps.map((step, index) => (
            <View key={step.title} className={`onboarding-dot ${index === currentStep ? 'onboarding-dot-active' : ''}`} />
          ))}
        </View>

        <View className='onboarding-actions'>
          <Button className={`onboarding-next ${currentStep === steps.length - 1 ? 'onboarding-next-final' : ''}`} onClick={next}>
            <Text>{currentStep === steps.length - 1 ? '立即开启' : '继续探索'}</Text>
            <Icon name={currentStep === steps.length - 1 ? 'rocket' : 'arrow-right'} size={20} className='onboarding-next-icon' />
          </Button>
          <Button className='onboarding-skip' onClick={openLogin}>跳过引导</Button>
        </View>
      </View>
    </View>
  )
}

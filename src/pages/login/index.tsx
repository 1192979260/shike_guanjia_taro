import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import Taro from '@tarojs/taro'
import { Button, Input, Text, View } from '@tarojs/components'
import { Icon } from '@/components'
import { ApiError } from '@/services/api-client'
import { useAuthStore } from '@/store/auth-store'
import { useChildStore } from '@/store/child-store'
import { useClassStore } from '@/store/class-store'
import { shouldOpenHomePage } from '@/utils/onboarding'
import './index.scss'

function AppMark() {
  return (
    <View className='app-mark'>
      <Icon name='book-open-check' size={42} className='app-mark-icon' />
      <View className='app-mark-badge'>
        <Icon name='sparkles' size={22} className='app-mark-badge-icon' />
      </View>
    </View>
  )
}

type AuthFieldIcon = 'phone' | 'lock'

function FieldIcon({ type }: { type: AuthFieldIcon }) {
  return (
    <View className='auth-field-icon'>
      <Icon name={type === 'phone' ? 'smartphone' : 'lock-keyhole'} size={21} />
    </View>
  )
}

function EyeIcon({ active }: { active?: boolean }) {
  return (
    <View className={`auth-eye-icon ${active ? 'auth-eye-icon-active' : ''}`}>
      <Icon name={active ? 'eye-off' : 'eye'} size={22} />
    </View>
  )
}

function AuthTextField({
  label,
  icon,
  value,
  placeholder,
  type = 'text',
  password,
  maxlength,
  rightSlot,
  onInput
}: {
  label: string
  icon: AuthFieldIcon
  value: string
  placeholder: string
  type?: 'text' | 'number'
  password?: boolean
  maxlength?: number
  rightSlot?: ReactNode
  onInput: (value: string) => void
}) {
  const [focused, setFocused] = useState(false)
  const lifted = focused || value.length > 0

  return (
    <View className={`auth-field ${focused ? 'auth-field-active' : ''} ${lifted ? 'auth-field-lifted' : ''} ${rightSlot ? 'auth-field-with-action' : ''}`}>
      {lifted && <Text className='floating-label'>{label}</Text>}
      <FieldIcon type={icon} />
      <Input
        className='auth-input'
        value={value}
        maxlength={maxlength}
        type={type}
        password={password}
        placeholder={lifted ? placeholder : label}
        placeholderClass={lifted ? 'auth-input-placeholder' : 'auth-input-inline-label'}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onInput={(event) => onInput(event.detail.value)}
      />
      {rightSlot}
    </View>
  )
}

export default function LoginPage() {
  const restoreSession = useAuthStore((state) => state.restoreSession)
  const isInitialized = useAuthStore((state) => state.isInitialized)
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn)
  const onboardingDone = useAuthStore((state) => state.onboardingDone)
  const login = useAuthStore((state) => state.login)
  const register = useAuthStore((state) => state.register)
  const isLoading = useAuthStore((state) => state.isLoading)
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [agreed, setAgreed] = useState(true)
  const [isRegistering, setIsRegistering] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  useEffect(() => {
    restoreSession()
  }, [restoreSession])

  useEffect(() => {
    if (!isInitialized || !isLoggedIn) return
    let cancelled = false

    const routeAfterLogin = async () => {
      await Promise.all([
        useChildStore.getState().loadChildren(),
        useClassStore.getState().loadClasses()
      ])
      if (cancelled) return

      const { children } = useChildStore.getState()
      const { classes } = useClassStore.getState()
      const goHome = shouldOpenHomePage(onboardingDone, children.length, classes.length)
      if (goHome && !useAuthStore.getState().onboardingDone) {
        useAuthStore.getState().setOnboardingDone()
      }
      Taro.reLaunch({ url: goHome ? '/pages/home/index' : '/pages/onboarding/index' })
    }

    routeAfterLogin()

    return () => {
      cancelled = true
    }
  }, [isInitialized, isLoggedIn, onboardingDone])

  const messageFor = (error: unknown) => {
    if (error instanceof ApiError) {
      if (error.code === 'UNAUTHORIZED') return '手机号或密码错误'
      if (error.code === 'BAD_REQUEST' && isRegistering && error.message === 'Phone already registered') return '该手机号已注册'
      if (error.code === 'BAD_REQUEST') return '请检查手机号或密码'
      return error.message
    }
    return isRegistering ? '注册失败，请检查手机号或密码' : '手机号或密码错误'
  }

  const submit = async () => {
    const normalizedPhone = phone.trim()
    if (normalizedPhone.length !== 11) {
      Taro.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }
    if (password.length < 6) {
      Taro.showToast({ title: '请输入至少 6 位密码', icon: 'none' })
      return
    }
    if (isRegistering && confirmPassword !== password) {
      Taro.showToast({ title: '两次输入的密码不一致', icon: 'none' })
      return
    }
    if (isRegistering && !agreed) {
      Taro.showToast({ title: '请先阅读并同意用户协议和隐私政策', icon: 'none' })
      return
    }
    try {
      if (isRegistering) {
        await register(normalizedPhone, password)
      } else {
        await login(normalizedPhone, password)
      }
    } catch (error) {
      Taro.showToast({ title: messageFor(error), icon: 'none' })
    }
  }

  const toggleMode = () => {
    setIsRegistering(!isRegistering)
    setPassword('')
    setConfirmPassword('')
  }

  return (
    <View className='auth-page'>
      <View className='brand-area'>
        <AppMark />
        <Text className='brand-title'>Lesson Butler</Text>
        <Text className='brand-subtitle'>让课程管理变得如拆开贴纸书般轻松</Text>
      </View>

      <View className={`auth-card ${isRegistering ? 'auth-card-register' : ''}`}>
        <Text className='form-title'>{isRegistering ? '创建账号' : '欢迎回来'}</Text>
        <Text className='form-subtitle'>{isRegistering ? '用手机号和密码创建你的家庭账号' : '输入手机号和密码，开启有序的一天'}</Text>

        <AuthTextField
          label='手机号码'
          icon='phone'
          value={phone}
          maxlength={11}
          type='number'
          placeholder='请输入 11 位手机号'
          onInput={setPhone}
        />

        <AuthTextField
          label='密码'
          icon='lock'
          value={password}
          password={!showPassword}
          placeholder='请输入密码'
          onInput={setPassword}
          rightSlot={(
            <View className='eye-button' onClick={() => setShowPassword(!showPassword)}>
              <EyeIcon active={showPassword} />
            </View>
          )}
        />

        {isRegistering && (
          <AuthTextField
            label='确认密码'
            icon='lock'
            value={confirmPassword}
            password={!showConfirmPassword}
            placeholder='请再次输入密码'
            onInput={setConfirmPassword}
            rightSlot={(
              <View className='eye-button' onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                <EyeIcon active={showConfirmPassword} />
              </View>
            )}
          />
        )}

        <Text className='mode-link' onClick={toggleMode}>
          {isRegistering ? '已有账号，去登录' : '没有账号，立即注册'}
        </Text>

        {isRegistering && (
          <View className='agreement-row' onClick={() => setAgreed(!agreed)}>
            <View className={`check-box ${agreed ? 'check-box-checked' : ''}`}>
              {agreed && <View className='check-mark' />}
            </View>
            <Text>我已阅读并同意《用户协议》与《隐私政策》</Text>
          </View>
        )}

        <Button className='submit-button' loading={isLoading} onClick={submit}>
          <Icon name={isRegistering ? 'user-round-plus' : 'log-in'} size={20} className='submit-icon' />
          <Text>{isRegistering ? '注册并进入' : '登录'}</Text>
        </Button>
      </View>

      {/* <View className='other-login'>
        <Text>其他登录方式</Text>
        <View className='fingerprint-button'>
          <Icon name='fingerprint' size={24} className='auth-fingerprint-icon' />
        </View>
      </View> */}
    </View>
  )
}

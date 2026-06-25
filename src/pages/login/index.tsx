import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { Button, Image, Input, Text, View } from '@tarojs/components'
import type { ITouchEvent } from '@tarojs/components/types/common'
import { Icon, RouteLoading } from '@/components'
import type { FamilyRelation } from '@/models'
import { authService } from '@/services/auth-service'
import { ApiError } from '@/services/api-client'
import { useAuthStore } from '@/store/auth-store'
import { useChildStore } from '@/store/child-store'
import { routeAfterLoginUrl } from '@/utils/onboarding'
import { relationLabel } from '@/utils/format'
import './index.scss'

const assistantAvatar = require('../../assets/images/home-avatar.jpg') as string

const rawErrorMessage = (error: unknown, fallback: string): string => {
  if (typeof (error as { errMsg?: unknown } | undefined)?.errMsg === 'string') {
    return (error as { errMsg: string }).errMsg
  }
  return error instanceof Error && error.message ? error.message : fallback
}

function FloatingDecorations() {
  return (
    <View className='floating-layer'>
      <View className='floating-icon floating-cloud'><Icon name='cloud' size={36} /></View>
      <View className='floating-icon floating-star'><Icon name='star' size={30} /></View>
      <View className='floating-icon floating-edit'><Icon name='edit-3' size={24} /></View>
      <View className='floating-icon floating-sun'><Icon name='sun' size={46} /></View>
      <View className='floating-icon floating-draw'><Icon name='pencil' size={24} /></View>
    </View>
  )
}

function FieldIcon({ type }: { type: 'phone' | 'password' }) {
  return (
    <View className='field-icon auth-field-icon'>
      <Icon name={type === 'phone' ? 'smartphone' : 'lock-keyhole'} size={21} />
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
  label?: string
  icon: 'phone' | 'password'
  value: string
  placeholder: string
  type?: 'text' | 'number'
  password?: boolean
  maxlength?: number
  rightSlot?: React.ReactNode
  onInput: (value: string) => void
}) {
  const [focused, setFocused] = useState(false)

  return (
    <View className={`auth-field ${focused ? 'auth-field-active' : ''} ${rightSlot ? 'auth-field-with-action' : ''}`}>
      <Text className='floating-label'>{label}</Text>
      <FieldIcon type={icon} />
      <Input
        className='auth-input'
        value={value}
        maxlength={maxlength}
        type={type}
        password={password}
        placeholder={placeholder}
        placeholderClass='auth-input-placeholder'
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onInput={(event) => onInput(event.detail.value)}
      />
      {rightSlot}
    </View>
  )
}

function RoleSelector({
  value,
  onChange
}: {
  value: FamilyRelation
  onChange: (value: FamilyRelation) => void
}) {
  const roles: Array<{ value: FamilyRelation; icon: 'heart' | 'smile' }> = [
    { value: 'mother', icon: 'heart' },
    { value: 'father', icon: 'smile' }
  ]

  return (
    <View className='role-field'>
      <Text className='role-field-label'>我是</Text>
      <View className='role-options'>
        {roles.map((role) => (
          <View
            key={role.value}
            className={`role-option ${value === role.value ? 'role-option-active' : ''}`}
            onClick={() => onChange(role.value)}
          >
            <Icon name={role.icon} size={18} />
            <Text>{relationLabel(role.value)}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

function LockedRole({ value, isLoading }: { value: FamilyRelation; isLoading: boolean }) {
  return (
    <View className='role-field role-field-locked'>
      <Text className='role-field-label'>我是</Text>
      <View className='locked-role-pill'>
        <Icon name='lock-keyhole' size={18} />
        <Text>{relationLabel(value)}</Text>
      </View>
      <Text className='role-invite-note'>{isLoading ? '正在确认邀请' : '已按家庭邀请锁定'}</Text>
    </View>
  )
}

function RoleChecking() {
  return (
    <View className='role-field role-field-checking'>
      <Text className='role-field-label'>我是</Text>
      <View className='locked-role-pill'>
        <Icon name='loader-circle' size={18} />
        <Text>确认邀请中</Text>
      </View>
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
  const [agreed, setAgreed] = useState(false)
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  const [relation, setRelation] = useState<FamilyRelation>('mother')
  const [invitedRelation, setInvitedRelation] = useState<FamilyRelation | undefined>()
  const [isCheckingInvite, setIsCheckingInvite] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  useEffect(() => {
    restoreSession()
  }, [restoreSession])

  useEffect(() => {
    if (!isInitialized) return
    if (!isLoggedIn) {
      if (!onboardingDone) Taro.reLaunch({ url: '/pages/onboarding/index' })
      return
    }
    let cancelled = false

    const routeAfterLogin = async () => {
      await useChildStore.getState().loadChildren()
      if (cancelled) return

      const { children } = useChildStore.getState()
      Taro.reLaunch({ url: routeAfterLoginUrl(children.length) })
    }

    routeAfterLogin()

    return () => {
      cancelled = true
    }
  }, [isInitialized, isLoggedIn, onboardingDone])

  useEffect(() => {
    const normalizedPhone = phone.trim()
    if (!isRegistering || normalizedPhone.length !== 11) {
      setInvitedRelation(undefined)
      setIsCheckingInvite(false)
      return
    }

    let cancelled = false
    setInvitedRelation(undefined)
    setIsCheckingInvite(true)
    const timer = setTimeout(async () => {
      try {
        const context = await authService.getRegisterContext(normalizedPhone)
        if (cancelled) return
        const nextRelation = context.invited ? context.relation : undefined
        setInvitedRelation(nextRelation)
        if (nextRelation) setRelation(nextRelation)
      } catch {
        if (!cancelled) setInvitedRelation(undefined)
      } finally {
        if (!cancelled) setIsCheckingInvite(false)
      }
    }, 300)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [isRegistering, phone])

  const messageFor = (error: unknown) => {
    if (error instanceof ApiError) {
      if (error.code === 'UNAUTHORIZED') return '手机号或密码错误'
      if (error.code === 'BAD_REQUEST') return error.message || (isRegistering ? '注册失败，请检查手机号和密码' : '请检查手机号和密码')
      if (error.code === 'NETWORK_ERROR') return '网络异常，请稍后重试'
      return error.message
    }
    return rawErrorMessage(error, isRegistering ? '注册失败，请稍后重试' : '登录失败，请稍后重试')
  }

  const openLegalPage = (url: string, event: ITouchEvent) => {
    event.stopPropagation()
    Taro.navigateTo({ url })
  }

  const showAgreementToast = () => {
    Taro.showToast({ title: '请先勾选并同意服务协议和隐私政策', icon: 'none' })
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
    if (!agreed) {
      showAgreementToast()
      return
    }
    try {
      if (isRegistering) {
        await register(normalizedPhone, password, invitedRelation ?? relation)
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
    setRelation('mother')
    setInvitedRelation(undefined)
    setIsCheckingInvite(false)
    setShowPassword(false)
    setShowConfirmPassword(false)
  }

  if (!isInitialized || isLoggedIn || !onboardingDone) {
    return <RouteLoading text='Loading' />
  }

  return (
    <View className='auth-page'>
      <FloatingDecorations />

      <View className='brand-area'>
        <View className='assistant-wrap'>
          <View className='assistant-glow' />
          <View className='assistant-card'>
            <Image className='assistant-image' src={assistantAvatar} mode='aspectFill' />
            <View className='assistant-badge'>
              <Icon name='sparkles' size={22} />
            </View>
          </View>
        </View>
        <View className='brand-copy'>
          <Text className='brand-title'>童课管家</Text>
          <Text className='brand-subtitle'>欢迎回来！让管理孩子的课程变得像贴贴纸一样有趣和简单。</Text>
        </View>
      </View>

      <View className={`auth-card ${isRegistering ? 'auth-card-register' : ''}`}>
        {/* <View className='auth-card-head'>
          <Text className='form-title'>{isRegistering ? '创建账号' : '手机号登录'}</Text>
          <Text className='form-subtitle'>{isRegistering ? '用手机号和密码创建家庭账号。' : '输入已注册手机号和密码继续使用。'}</Text>
        </View> */}

        <View className='auth-fields'>
          <AuthTextField
            // label='手机号码'
            icon='phone'
            value={phone}
            maxlength={11}
            type='number'
            placeholder='请输入 11 位手机号'
            onInput={setPhone}
          />
          <AuthTextField
            // label='密码'
            icon='password'
            value={password}
            password={!showPassword}
            placeholder='请输入密码'
            onInput={setPassword}
            rightSlot={(
              <View className='eye-button' onClick={() => setShowPassword(!showPassword)}>
                <Icon name={showPassword ? 'eye-off' : 'eye'} size={22} />
              </View>
            )}
          />
          {isRegistering && (
            <>
              <AuthTextField
                // label='确认密码'
                icon='password'
                value={confirmPassword}
                password={!showConfirmPassword}
                placeholder='请再次输入密码'
                onInput={setConfirmPassword}
                rightSlot={(
                  <View className='eye-button' onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                    <Icon name={showConfirmPassword ? 'eye-off' : 'eye'} size={22} />
                  </View>
                )}
              />
              {invitedRelation ? (
                <LockedRole value={invitedRelation} isLoading={isCheckingInvite} />
              ) : isCheckingInvite && phone.trim().length === 11 ? (
                <RoleChecking />
              ) : (
                <RoleSelector value={relation} onChange={setRelation} />
              )}
            </>
          )}
        </View>

        <Button className='submit-button' loading={isLoading} disabled={isLoading} onClick={submit}>
          <Icon name={isRegistering ? 'user-round-plus' : 'log-in'} size={22} className='submit-icon' />
          <Text>{isRegistering ? '注册并登录' : '登录'}</Text>
        </Button>

        <View className='mode-row'>
          <Text>{isRegistering ? '已有账号？' : '还没有账号？'}</Text>
          <Text className='mode-link' onClick={toggleMode}>{isRegistering ? '返回登录' : '立即注册'}</Text>
        </View>
      </View>

      <View className={`agreement-card ${!agreed ? 'agreement-card-pending' : ''}`}>
        <View className='agreement-row' onClick={() => setAgreed(!agreed)}>
          <View className={`check-box ${agreed ? 'check-box-checked' : ''}`}>
            {agreed && <View className='check-mark' />}
          </View>
          <View className='agreement-copy'>
            <Text>请阅读并同意以下条款，以便我们为您提供更好的服务。允许我们在必要场景下，合理使用您的个人信息。</Text>
            <Text className='agreement-link' onClick={(event) => openLegalPage('/pages/service/index', event)}>《用户服务协议》</Text>
            <Text>、</Text>
            <Text className='agreement-link' onClick={(event) => openLegalPage('/pages/privacy/index', event)}>《隐私政策》</Text>
            <Text>及内容使用规定。</Text>
          </View>
        </View>
      </View>
    </View>
  )
}

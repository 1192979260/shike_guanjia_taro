import { apiClient } from './api-client'
import Taro from '@tarojs/taro'
import type { LessonReminderSubscriptionPayload, LessonReminderSubscriptionResult, ReminderSettings } from '@/models'

export const LESSON_REMINDER_TEMPLATE_ID = (
  process.env.TARO_APP_LESSON_REMINDER_TEMPLATE_ID ||
  'pluT-ikzv-p5mBwXhcWIApzQqe4eyYQVyKlhha0h1b4'
).trim()

const subscriptionResultText = (value?: string): string => {
  if (value === 'reject') return '你还没有允许上课提醒订阅'
  if (value === 'ban') return '订阅消息能力已被微信平台封禁'
  if (value === 'filter') return '模板标题同名被微信过滤，请检查模板配置'
  return '订阅授权失败，请稍后再试'
}

const ensureWeappRuntime = () => {
  if (Taro.getEnv() !== Taro.ENV_TYPE.WEAPP) {
    throw new Error('订阅消息只能在微信小程序环境中使用')
  }
}

const ensureTemplateId = () => {
  if (!LESSON_REMINDER_TEMPLATE_ID) {
    throw new Error('请先配置 TARO_APP_LESSON_REMINDER_TEMPLATE_ID')
  }
}

const rawErrorMessage = (error: unknown, fallback: string): string => {
  if (typeof (error as { errMsg?: unknown } | undefined)?.errMsg === 'string') {
    return (error as { errMsg: string }).errMsg
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return fallback
}

export const reminderService = {
  getReminderSettings(): Promise<ReminderSettings> {
    return apiClient.get('/api/reminder-settings')
  },

  updateReminderSettings(settings: ReminderSettings): Promise<ReminderSettings> {
    return apiClient.patch('/api/reminder-settings', settings as unknown as Record<string, unknown>)
  },

  async requestLessonReminderSubscribe(): Promise<void> {
    ensureWeappRuntime()
    ensureTemplateId()

    const result = await Taro.requestSubscribeMessage({
      tmplIds: [LESSON_REMINDER_TEMPLATE_ID]
    } as Parameters<typeof Taro.requestSubscribeMessage>[0]).catch((error) => {
      throw new Error(`微信订阅授权调用失败：${rawErrorMessage(error, '请在微信内重试')}`)
    })
    const status = (result as Record<string, string | undefined>)[LESSON_REMINDER_TEMPLATE_ID]
    if (status !== 'accept') {
      throw new Error(subscriptionResultText(String(status)))
    }

    const login = await Taro.login().catch((error) => {
      throw new Error(`微信登录凭证获取失败：${rawErrorMessage(error, '请稍后再试')}`)
    })
    if (!login.code) {
      throw new Error('获取微信登录凭证失败')
    }
    await apiClient.post('/api/auth/wechat-session', { code: login.code }).catch((error) => {
      throw new Error(`微信会话登记失败：${rawErrorMessage(error, '请检查云托管配置')}`)
    })
  },

  registerLessonReminders(payload: Omit<LessonReminderSubscriptionPayload, 'templateId'>): Promise<LessonReminderSubscriptionResult> {
    ensureTemplateId()
    return apiClient.post<LessonReminderSubscriptionResult>('/api/reminder-subscriptions', {
      ...payload,
      templateId: LESSON_REMINDER_TEMPLATE_ID
    }).catch((error) => {
      throw new Error(`提醒登记失败：${rawErrorMessage(error, '请稍后再试')}`)
    })
  }
}

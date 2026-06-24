import { create } from 'zustand'
import type { Family, FamilyMember, FamilyRelation } from '@/models'
import { ApiError } from '@/services/api-client'
import { authService } from '@/services/auth-service'
import { useAuthStore } from './auth-store'

export const familyErrorMessage = (code: string, fallback = '操作失败，请稍后重试'): string => {
  const map: Record<string, string> = {
    FAMILY_MEMBER_LIMIT_REACHED: '当前家庭最多支持 2 位成员',
    USER_ALREADY_IN_FAMILY: '该手机号已在当前家庭中',
    USER_ALREADY_IN_OTHER_FAMILY: '该手机号已加入其他家庭，不能重复邀请',
    CANNOT_REMOVE_LAST_MEMBER: '至少需要保留一位家庭成员',
    FAMILY_INVITE_EXPIRED: '邀请已过期，请重新发送',
    FAMILY_INVITE_NOT_FOUND: '邀请不存在或已失效',
    FAMILY_NOT_FOUND: '家庭不存在或已失效，请重新登录'
  }
  return map[code] ?? fallback
}

interface FamilyState {
  family?: Family
  members: FamilyMember[]
  isLoading: boolean
  isMutating: boolean
  sessionInvalidated: boolean
  error?: string
  canAddMember: () => boolean
  loadFamily: () => Promise<void>
  addMember: (phone: string, relation: FamilyRelation) => Promise<boolean>
  removeMember: (memberId: string) => Promise<boolean>
  clear: () => void
}

export const useFamilyStore = create<FamilyState>((set, get) => ({
  members: [],
  isLoading: false,
  isMutating: false,
  sessionInvalidated: false,

  canAddMember: () => get().members.length < 2,

  async loadFamily() {
    if (!useAuthStore.getState().isLoggedIn) {
      get().clear()
      return
    }
    set({ isLoading: true, error: undefined, sessionInvalidated: false })
    try {
      const family = await authService.getFamily()
      const members = await authService.getFamilyMembers()
      set({ family, members, isLoading: false })
    } catch (error) {
      const message = error instanceof ApiError ? familyErrorMessage(error.code, error.message) : '加载家庭失败'
      set({
        error: message,
        sessionInvalidated: error instanceof ApiError && error.code === 'FAMILY_NOT_FOUND',
        isLoading: false
      })
    }
  },

  async addMember(phone, relation) {
    if (get().isMutating) return false
    if (!/^\+?\d{10,15}$/.test(phone.trim())) {
      set({ error: '请输入有效手机号' })
      return false
    }
    if (!get().canAddMember()) {
      set({ error: familyErrorMessage('FAMILY_MEMBER_LIMIT_REACHED') })
      return false
    }
    set({ isMutating: true, error: undefined })
    try {
      await authService.addFamilyMember(phone.trim(), relation)
      await get().loadFamily()
      set({ isMutating: false })
      return true
    } catch (error) {
      const message = error instanceof ApiError ? familyErrorMessage(error.code, error.message) : '添加成员失败'
      set({ error: message, isMutating: false })
      return false
    }
  },

  async removeMember(memberId) {
    if (get().isMutating) return false
    if (get().members.length <= 1) {
      set({ error: familyErrorMessage('CANNOT_REMOVE_LAST_MEMBER') })
      return false
    }
    set({ isMutating: true, error: undefined })
    try {
      await authService.removeFamilyMember(memberId)
      await get().loadFamily()
      set({ isMutating: false })
      return true
    } catch (error) {
      const message = error instanceof ApiError ? familyErrorMessage(error.code, error.message) : '移除成员失败'
      set({ error: message, isMutating: false })
      return false
    }
  },

  clear() {
    set({ family: undefined, members: [], isLoading: false, isMutating: false, sessionInvalidated: false, error: undefined })
  }
}))

import { apiClient, hasString, isObject, setAuthToken, validateObject } from './api-client'
import type { AuthPayload, Family, FamilyMember, FamilyRelation, RegisterContext, User } from '@/models'
import { clearSession, saveSession } from '@/utils/storage'

const isUser = (value: unknown): value is User =>
  isObject(value) && hasString(value, 'id') && hasString(value, 'phone') && hasString(value, 'createdAt')

const isFamily = (value: unknown): value is Family =>
  isObject(value) && hasString(value, 'id') && hasString(value, 'name') && Array.isArray(value.members)

const isAuthPayload = (value: unknown): value is AuthPayload =>
  isObject(value) && hasString(value, 'token') && isUser(value.user) && isFamily(value.family)

const isFamilyRelation = (value: unknown): value is FamilyRelation =>
  value === 'mother' || value === 'father'

const isRegisterContext = (value: unknown): value is RegisterContext =>
  isObject(value) &&
  hasString(value, 'phone') &&
  typeof value.invited === 'boolean' &&
  (value.invited ? isFamilyRelation(value.relation) : value.relation === undefined || isFamilyRelation(value.relation))

const validateAuthPayload = validateObject<AuthPayload>('登录', isAuthPayload)
const validateRegisterContext = validateObject<RegisterContext>('注册上下文', isRegisterContext)
const storePayload = (payload: AuthPayload): User => {
  setAuthToken(payload.token)
  saveSession(payload.user.phone, payload.token, payload.family.id)
  return payload.user
}

export const authService = {
  async register(phone: string, password: string, relation: FamilyRelation = 'mother'): Promise<AuthPayload> {
    const payload = await apiClient.post<AuthPayload>('/api/auth/register', { phone, password, relation }, validateAuthPayload)
    storePayload(payload)
    return payload
  },

  getRegisterContext(phone: string): Promise<RegisterContext> {
    return apiClient.get('/api/auth/register-context', { phone }, validateRegisterContext)
  },

  async login(phone: string, password: string): Promise<AuthPayload> {
    const payload = await apiClient.post<AuthPayload>('/api/auth/login', { phone, password }, validateAuthPayload)
    storePayload(payload)
    return payload
  },

  me(): Promise<{ user: User; family: Family }> {
    return apiClient.get('/api/auth/me')
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post<Record<string, never>>('/api/auth/logout')
    } finally {
      setAuthToken(undefined)
      clearSession()
    }
  },

  getFamily(): Promise<Family> {
    return apiClient.get('/api/family')
  },

  getFamilyMembers(): Promise<FamilyMember[]> {
    return apiClient.get('/api/family/members')
  },

  addFamilyMember(phone: string, relation: FamilyRelation): Promise<FamilyMember> {
    return apiClient.post('/api/family/members', { phone, relation })
  },

  removeFamilyMember(memberId: string): Promise<Record<string, never>> {
    return apiClient.delete(`/api/family/members/${memberId}`)
  }
}

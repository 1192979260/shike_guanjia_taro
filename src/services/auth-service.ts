import { apiClient, setAuthToken } from './api-client'
import type { AuthPayload, Family, FamilyMember, FamilyRelation, User } from '@/models'
import { clearSession, saveSession } from '@/utils/storage'

const storePayload = (payload: AuthPayload): User => {
  setAuthToken(payload.token)
  saveSession(payload.user.phone, payload.token, payload.family.id)
  return payload.user
}

export const authService = {
  async register(phone: string, password: string): Promise<AuthPayload> {
    const payload = await apiClient.post<AuthPayload>('/api/auth/register', { phone, password })
    storePayload(payload)
    return payload
  },

  async login(phone: string, password: string): Promise<AuthPayload> {
    const payload = await apiClient.post<AuthPayload>('/api/auth/login', { phone, password })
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

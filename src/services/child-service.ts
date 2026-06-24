import { apiClient } from './api-client'
import type { Child, ChildColor, ChildGender, TrainingClass } from '@/models'

export const childService = {
  createChild(data: { name: string; gender?: ChildGender | null; color?: ChildColor | null; age?: number | null; avatarUrl?: string | null }): Promise<Child> {
    return apiClient.post('/api/children', data)
  },

  getChildren(): Promise<Child[]> {
    return apiClient.get('/api/children')
  },

  getChild(childId: string): Promise<Child> {
    return apiClient.get(`/api/children/${childId}`)
  },

  getChildClasses(childId: string): Promise<TrainingClass[]> {
    return apiClient.get(`/api/children/${childId}/classes`)
  },

  updateChild(childId: string, data: { name?: string; gender?: ChildGender | null; color?: ChildColor | null; age?: number | null; avatarUrl?: string | null }): Promise<Child> {
    return apiClient.patch(`/api/children/${childId}`, data)
  },

  deleteChild(childId: string): Promise<Record<string, never>> {
    return apiClient.delete(`/api/children/${childId}`)
  }
}

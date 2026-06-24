import { create } from 'zustand'
import type { Child, ChildColor, ChildGender } from '@/models'
import { childService } from '@/services/child-service'
import { useDataSyncStore } from './data-sync-store'

interface ChildState {
  children: Child[]
  isLoading: boolean
  error?: string
  loadChildren: () => Promise<void>
  addChild: (name: string, age?: number | null, gender?: ChildGender | null, color?: ChildColor | null, avatarUrl?: string | null) => Promise<Child | undefined>
  updateChild: (child: Child) => Promise<Child | undefined>
  removeChild: (childId: string) => Promise<boolean>
}

export const useChildStore = create<ChildState>((set, get) => ({
  children: [],
  isLoading: false,

  async loadChildren() {
    set({ isLoading: true, error: undefined })
    try {
      const children = await childService.getChildren()
      set({ children, isLoading: false })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载宝贝失败', isLoading: false })
    }
  },

  async addChild(name, age, gender, color, avatarUrl) {
    set({ isLoading: true, error: undefined })
    try {
      const child = await childService.createChild({ name, age, gender, color, avatarUrl })
      set({ children: [...get().children, child], isLoading: false })
      useDataSyncStore.getState().markDataDirty()
      return child
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '添加宝贝失败', isLoading: false })
      return undefined
    }
  },

  async updateChild(child) {
    set({ isLoading: true, error: undefined })
    try {
      const updated = await childService.updateChild(child.id, child)
      set({
        children: get().children.map((item) => (item.id === child.id ? updated : item)),
        isLoading: false
      })
      useDataSyncStore.getState().markDataDirty()
      return updated
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '更新宝贝失败', isLoading: false })
      return undefined
    }
  },

  async removeChild(childId) {
    set({ isLoading: true, error: undefined })
    try {
      await childService.deleteChild(childId)
      set({ children: get().children.filter((child) => child.id !== childId), isLoading: false })
      useDataSyncStore.getState().markDataDirty()
      return true
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '删除宝贝失败', isLoading: false })
      return false
    }
  }
}))

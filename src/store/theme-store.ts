import { create } from 'zustand'
import type { ThemeSkin } from '@/models'
import { themeService } from '@/services/theme-service'
import { cachedThemeSkin, cacheThemeSkin } from '@/utils/storage'

interface ThemeState {
  skin: ThemeSkin
  initialized: boolean
  isSaving: boolean
  error?: string
  init: () => void
  syncFromServer: () => Promise<void>
  setSkin: (skin: ThemeSkin) => Promise<void>
}

export const useThemeStore = create<ThemeState>((set) => ({
  skin: 'warm',
  initialized: false,
  isSaving: false,

  init() {
    set({ skin: cachedThemeSkin(), initialized: true })
  },

  async syncFromServer() {
    try {
      const skin = await themeService.getThemePreference()
      cacheThemeSkin(skin)
      set({ skin, error: undefined })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '同步主题失败' })
    }
  },

  async setSkin(skin) {
    cacheThemeSkin(skin)
    set({ skin, isSaving: true, error: undefined })
    try {
      const saved = await themeService.updateThemePreference(skin)
      cacheThemeSkin(saved)
      set({ skin: saved, isSaving: false })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '保存主题失败', isSaving: false })
    }
  }
}))

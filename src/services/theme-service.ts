import { apiClient } from './api-client'
import type { ThemeSkin } from '@/models'

export const themeService = {
  async getThemePreference(): Promise<ThemeSkin> {
    const data = await apiClient.get<{ skin?: ThemeSkin; themeSkin?: ThemeSkin }>('/api/preferences/theme')
    return data.skin ?? data.themeSkin ?? 'warm'
  },

  async updateThemePreference(skin: ThemeSkin): Promise<ThemeSkin> {
    const data = await apiClient.patch<{ skin?: ThemeSkin; themeSkin?: ThemeSkin }>('/api/preferences/theme', { skin })
    return data.skin ?? data.themeSkin ?? skin
  }
}

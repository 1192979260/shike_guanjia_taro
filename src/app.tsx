import { PropsWithChildren, useEffect } from 'react'
import { useLaunch } from '@tarojs/taro'
import { View } from '@tarojs/components'
import { useThemeStore } from '@/store/theme-store'
import { useAuthStore } from '@/store/auth-store'
import { ErrorBoundary } from '@/components/error-boundary'
import './app.scss'

function App({ children }: PropsWithChildren) {
  const skin = useThemeStore((state) => state.skin)
  const initTheme = useThemeStore((state) => state.init)
  const restoreSession = useAuthStore((state) => state.restoreSession)

  useLaunch(() => {
    if (process.env.TARO_ENV !== 'weapp') return
    const env = process.env.TARO_APP_CLOUDBASE_ENV
    const cloud = (globalThis as { wx?: { cloud?: { init?: (options?: { env?: string; traceUser?: boolean }) => void } } }).wx?.cloud
    if (!cloud?.init || !env) return
    cloud.init({
      env,
      traceUser: true
    })
  })

  useEffect(() => {
    initTheme()
    restoreSession()
  }, [initTheme, restoreSession])

  return (
    <ErrorBoundary>
      <View className={`app-theme ${skin === 'warm' ? '' : `app-theme-${skin}`}`.trim()}>{children}</View>
    </ErrorBoundary>
  )
}

export default App

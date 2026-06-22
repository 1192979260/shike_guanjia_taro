import { PropsWithChildren } from 'react'
import { useLaunch } from '@tarojs/taro'
import { View } from '@tarojs/components'
import './app.scss'

function App({ children }: PropsWithChildren) {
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

  return <View className='app-theme'>{children}</View>
}

export default App

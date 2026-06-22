import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'

const fallbackTop = 44

export function useCustomNavTop() {
  const [top, setTop] = useState(fallbackTop)

  useEffect(() => {
    try {
      const systemInfo = Taro.getSystemInfoSync()
      const statusBarHeight = systemInfo.statusBarHeight ?? 44
      setTop(statusBarHeight)
    } catch {
      setTop(fallbackTop)
    }
  }, [])

  return top
}

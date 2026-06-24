import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'

const fallbackTop = 44
const fallbackClearance = 88
const navGap = 12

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

export function useCustomNavClearance() {
  const [clearance, setClearance] = useState(fallbackClearance)

  useEffect(() => {
    try {
      const systemInfo = Taro.getSystemInfoSync()
      const statusBarHeight = systemInfo.statusBarHeight ?? fallbackTop
      const menuButton = Taro.getMenuButtonBoundingClientRect()
      setClearance(menuButton?.bottom ? menuButton.bottom + navGap : statusBarHeight + fallbackTop)
    } catch {
      setClearance(fallbackClearance)
    }
  }, [])

  return clearance
}

import { Component, type ErrorInfo, type ReactNode } from 'react'
import { View, Text, Button } from '@tarojs/components'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

/** Catches render errors so a malformed API response (e.g. undefined property
 *  access) doesn't white-screen the whole page. Shows a reload affordance. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || '页面渲染异常' }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' })
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={{ padding: '48rpx 32rpx', textAlign: 'center' }}>
          <Text style={{ display: 'block', fontSize: '32rpx', marginBottom: '16rpx' }}>
            页面出错了
          </Text>
          <Text style={{ display: 'block', fontSize: '26rpx', color: '#999', marginBottom: '32rpx' }}>
            {this.state.message}
          </Text>
          <Button size='mini' onClick={this.handleReload}>重试</Button>
        </View>
      )
    }
    return this.props.children
  }
}

import Taro from '@tarojs/taro'
import { Button, Text, View } from '@tarojs/components'
import { Icon, useCustomNavTop } from '@/components'
import './index.scss'

const collectionItems = [
  { title: '账户信息', copy: '您的手机号以及为孩子设置的个人资料。' },
  { title: '课程记录', copy: '课程类别、剩余课时、考勤签到记录。' },
  { title: '设备信息', copy: '设备型号、IP 地址和必要操作日志。' }
]

const usageBoxes = [
  { icon: 'calendar-check', title: '日程安排', copy: '确保您的课程表实时更新，并向您发送课前提醒。' },
  { icon: 'trending-up', title: '统计分析', copy: '通过学习统计数据，帮助您更好地规划孩子的学习进度。' }
]


export default function PrivacyPage() {
  const navTop = useCustomNavTop()
  const topbarHeight = 64

  return (
    <View className='legal-page privacy-page' style={{ paddingTop: `${navTop + topbarHeight}px` }}>
      <View className='legal-topbar legal-topbar-centered' style={{ top: 0, height: `${navTop + topbarHeight}px`, paddingTop: `${navTop}px` }}>
        <View className='legal-back-button privacy-back-button' onClick={() => Taro.navigateBack()}>
          <Icon name='arrow-left' size={24} />
        </View>
        <Text className='legal-topbar-title'>隐私政策</Text>
        <View className='legal-topbar-spacer' />
      </View>

      <View className='privacy-main'>
        <View className='privacy-hero'>
          <View className='privacy-hero-icon'>
            <Icon name='shield-check' size={42} />
          </View>
          <Text className='privacy-hero-copy'>在 童课管家，我们非常重视您和您家人的隐私。本政策详细说明了我们如何保护您的数据，以便您能够放心地为孩子安排课程。</Text>
        </View>

        <View className='privacy-card'>
          <View className='privacy-card-head'>
            <View className='privacy-icon-box primary'>
              <Icon name='user-round-search' size={24} />
            </View>
            <Text className='privacy-card-title'>我们如何收集信息</Text>
          </View>
          <Text className='privacy-body'>为了给您提供最佳的课程管理体验，我们可能会收集以下类型的信息：</Text>
          <View className='privacy-list'>
            {collectionItems.map((item) => (
              <View className='privacy-list-item' key={item.title}>
                <Icon name='check-circle' size={16} className='privacy-check' />
                <View className='privacy-list-copy'>
                  <Text className='privacy-list-title'>{item.title}：</Text>
                  <Text className='privacy-list-text'>{item.copy}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View className='privacy-card'>
          <View className='privacy-card-head'>
            <View className='privacy-icon-box secondary'>
              <Icon name='chart-column' size={24} />
            </View>
            <Text className='privacy-card-title'>信息的使用方式</Text>
          </View>
          <Text className='privacy-body'>我们收集的信息将主要用于以下场景：</Text>
          <View className='usage-grid'>
            {usageBoxes.map((box) => (
              <View className='usage-box' key={box.title}>
                <Icon name={box.icon} size={24} className='usage-icon' />
                <Text className='usage-title'>{box.title}</Text>
                <Text className='usage-copy'>{box.copy}</Text>
              </View>
            ))}
          </View>
          <Text className='privacy-muted'>我们绝不会向第三方出售您的个人敏感信息。所有的分析数据均在加密环境下处理。</Text>
        </View>

        <View className='privacy-card'>
          <View className='privacy-card-head'>
            <View className='privacy-icon-box tertiary'>
              <Icon name='lock-keyhole' size={24} />
            </View>
            <Text className='privacy-card-title'>信息的存储与保护</Text>
          </View>
          <Text className='privacy-body'>童课管家 采用可靠的安全防护措施来保障您的数据安全：</Text>
          <View className='privacy-visual'>
            <View className='privacy-visual-bg' />
            <View className='privacy-visual-lock'>
              <Icon name='shield-check' size={44} />
            </View>
            <Text className='privacy-visual-copy'>您的隐私是我们最优先的守护</Text>
          </View>
          <View className='privacy-protect-list'>
            <View className='protect-item'>
              <View className='protect-bar' />
              <View>
                <Text className='protect-title'>数据加密</Text>
                <Text className='protect-copy'>所有传输中的数据均通过加密通道处理，静态存储数据也会采取必要保护措施。</Text>
              </View>
            </View>
            <View className='protect-item'>
              <View className='protect-bar' />
              <View>
                <Text className='protect-title'>存储期限</Text>
                <Text className='protect-copy'>我们仅在提供服务所需的期限内保留您的信息。您可以随时申请注销账户并删除相关数据。</Text>
              </View>
            </View>
          </View>
        </View>

        <View className='privacy-contact'>
          <Text className='privacy-contact-title'>对政策有疑问？</Text>
          <Text className='privacy-contact-copy'>如果您有任何关于隐私的问题，请随时联系我们的管家团队。</Text>
          <Text className='legal-footer-link'>1192979260@qq.com</Text>
        </View>

        <Text className='privacy-copyright'>最后更新日期：2026年6月24日{'\n'}© 2026 童课管家. All Rights Reserved.</Text>
      </View>

    </View>
  )
}

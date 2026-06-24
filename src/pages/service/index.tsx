import Taro from '@tarojs/taro'
import { Button, Text, View } from '@tarojs/components'
import { Icon, useCustomNavTop } from '@/components'
import './index.scss'

const sections = [
  {
    title: '账号注册与安全',
    body: [
      '1.1 用户在使用本软件前，需提供真实、准确、完整的个人资料（包括但不限于手机号、孩子昵称等）进行注册。',
      '1.2 用户应当妥善保管账号及密码，任何通过该账号进行的操作均视为用户本人的行为。如发现账号遭他人非法使用，应立即通知我们。',
      '1.3 本软件主要面向家长群体，旨在辅助管理儿童课业。未成年人应在监护人指导下使用。'
    ]
  },
  {
    title: '用户行为规范',
    body: [
      '2.1 用户承诺在使用 童课管家 服务过程中遵守国家法律法规、政策及公序良俗。',
      '2.2 严禁利用本软件从事任何非法活动，包括但不限于发布虚假信息、侵犯他人隐私或进行网络攻击。',
      '2.3 用户不得通过任何自动化手段（如爬虫、脚本等）抓取本软件内的数据或干扰系统的正常运行。'
    ]
  },
  {
    title: '知识产权',
    body: [
      '3.1 童课管家 的所有权、运营权及软件内包含的所有视觉设计、代码、排版、图标（统称“数字资产”）均归相关权利人所有。',
      '3.2 未经书面许可，用户不得对本软件进行反向工程、反向编译、反汇编或以其他方式尝试发现原始代码。',
      '3.3 用户在本软件内录入的课表、进度及孩子动态等内容，其权利归属于用户；我们仅为提供服务目的处理这些信息。'
    ]
  },
  {
    title: '隐私保护',
    body: [
      '4.1 我们高度重视您的隐私权，详细的隐私政策请参见专门的《隐私政策》文档。本协议与隐私政策共同构成您使用服务的基础。',
      '4.2 我们采用符合行业标准的加密技术保护您的数据安全。在使用本服务过程中产生的个人敏感信息，我们将严格依照相关法律执行。'
    ]
  },
  {
    title: '免责声明',
    body: [
      '5.1 童课管家 作为管理工具，致力于提供精准的课时提醒和进度跟踪。由于网络波动、设备系统升级或其他不可抗力导致的提醒延迟或数据误差，我们不承担超出法律规定范围的责任。',
      '5.2 对于用户因个人操作失误（如误删课程、填写错误课时等）造成的损失，由用户自行承担。'
    ]
  },
  {
    title: '协议修改与终止',
    body: [
      '6.1 我们有权根据产品迭代及法律变化，在必要时对本协议条款进行修改。修改后的协议一经发布即产生效力。',
      '6.2 用户有权随时注销账号并终止使用本软件。注销后，我们将在符合法律规定的时间内删除或匿名化处理您的个人信息。'
    ]
  }
]

export default function ServicePage() {
  const navTop = useCustomNavTop()
  const topbarHeight = 64

  return (
    <View className='legal-page service-page' style={{ paddingTop: `${navTop + topbarHeight}px` }}>
      <View className='legal-topbar' style={{ top: 0, height: `${navTop + topbarHeight}px`, paddingTop: `${navTop}px` }}>
        <View className='legal-topbar-left'>
          <View className='legal-back-button' onClick={() => Taro.navigateBack()}>
            <Icon name='arrow-left' size={24} />
          </View>
          <Text className='legal-topbar-title'>用户服务协议</Text>
        </View>
        <Icon name='shield-user' size={24} className='legal-topbar-icon legal-topbar-icon-filled' />
      </View>

      <View className='legal-main service-main'>
        <View className='legal-doc-head'>
          <View className='legal-doc-icon'>
            <Icon name='scroll-text' size={40} />
          </View>
          <Text className='legal-brand'>童课管家</Text>
          <Text className='legal-updated'>最后更新日期：2026年6月24日</Text>
        </View>

        <View className='service-card'>
          <View className='legal-orb legal-orb-primary' />
          <View className='legal-orb legal-orb-secondary' />
          <View className='service-content'>
            <Text className='service-intro'>欢迎使用 童课管家（以下简称“本软件”）。在本软件注册及使用过程中，请您务必审慎阅读并充分理解本《用户服务协议》的各条款内容。</Text>

            {sections.map((section, index) => (
              <View className='service-section' key={section.title}>
                <View className='service-title-row'>
                  <View className='service-title-mark' />
                  <Text className='service-title'>{index + 1}. {section.title}</Text>
                </View>
                <View className='service-paragraphs'>
                  {section.body.map((paragraph) => (
                    <Text className='service-body' key={paragraph}>{paragraph}</Text>
                  ))}
                </View>
              </View>
            ))}
          </View>

          <View className='service-confirm-panel'>
            <View className='service-confirm-row'>
              <View className='service-check-icon'>
                <Icon name='check-circle' size={20} />
              </View>
              <Text className='service-confirm-copy'>我已阅读并同意以上所有条款</Text>
            </View>
            <Button className='legal-primary-button' onClick={() => Taro.navigateBack()}>
              <Text>确认并继续</Text>
            </Button>
          </View>
        </View>

        <View className='legal-footer'>
          <Text>如有疑问，请通过 </Text>
          <Text className='legal-footer-link'>1192979260@qq.com</Text>
          <Text> 联系我们的管家团队。</Text>
        </View>
      </View>
    </View>
  )
}

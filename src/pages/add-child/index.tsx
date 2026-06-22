import { useState } from 'react'
import Taro from '@tarojs/taro'
import { Button, Input, Text, View } from '@tarojs/components'
import { FieldLabel, Icon, PageShell, StickerCard } from '@/components'
import { useChildStore } from '@/store/child-store'
import './index.scss'

export default function AddChildPage() {
  const addChild = useChildStore((state) => state.addChild)
  const isLoading = useChildStore((state) => state.isLoading)
  const [name, setName] = useState('')
  const [age, setAge] = useState('')

  const submit = async () => {
    if (!name.trim()) {
      Taro.showToast({ title: '姓名不能为空', icon: 'none' })
      return
    }
    const ageNumber = age ? Number(age) : undefined
    if (ageNumber !== undefined && (ageNumber < 0 || ageNumber > 18)) {
      Taro.showToast({ title: '年龄需在 0 到 18 岁之间', icon: 'none' })
      return
    }
    const child = await addChild(name.trim(), ageNumber)
    if (child) {
      Taro.showToast({ title: '已添加宝贝', icon: 'none' })
      Taro.navigateBack()
    }
  }

  return (
    <PageShell title='添加宝贝' subtitle='先把家庭里的小主角放进来' customNavbar>
      <StickerCard className='add-child-card'>
        <View className='add-child-hero'>
          <View className='add-child-badge'>
            <Icon name='baby' size={28} />
          </View>
          <View>
            <Text className='add-child-title'>新增宝贝资料</Text>
            <Text className='add-child-copy'>创建后会出现在首页筛选、班级归属和家庭共享里。</Text>
          </View>
        </View>
        <FieldLabel label='姓名' />
        <Input className='add-child-input' value={name} maxlength={50} placeholder='例如：小宝' onInput={(event) => setName(event.detail.value)} />
        <FieldLabel label='年龄' />
        <Input className='add-child-input' value={age} type='number' placeholder='可选，0-18' onInput={(event) => setAge(event.detail.value)} />
        <Button className='add-child-submit' loading={isLoading} onClick={submit}>保存宝贝</Button>
      </StickerCard>
    </PageShell>
  )
}

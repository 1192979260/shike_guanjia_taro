import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { Button, Input, Picker, Text, View } from '@tarojs/components'
import { ErrorView, FieldLabel, Icon, PageShell, StickerCard } from '@/components'
import type { FamilyRelation } from '@/models'
import { useFamilyStore } from '@/store/family-store'
import { relationLabel } from '@/utils/format'
import './index.scss'

const relations: FamilyRelation[] = ['mother', 'father']

export default function FamilySharingPage() {
  const loadFamily = useFamilyStore((state) => state.loadFamily)
  const members = useFamilyStore((state) => state.members)
  const error = useFamilyStore((state) => state.error)
  const addMember = useFamilyStore((state) => state.addMember)
  const removeMember = useFamilyStore((state) => state.removeMember)
  const isMutating = useFamilyStore((state) => state.isMutating)
  const [phone, setPhone] = useState('')
  const [relation, setRelation] = useState<FamilyRelation>('father')

  useEffect(() => {
    loadFamily()
  }, [loadFamily])

  const submit = async () => {
    const ok = await addMember(phone, relation)
    if (ok) {
      setPhone('')
      Taro.showToast({ title: '已添加家庭成员', icon: 'none' })
    }
  }

  const remove = async (memberId: string) => {
    const result = await Taro.showModal({ title: '移除家庭成员', content: '移除后该成员的活跃会话会失效。' })
    if (result.confirm && await removeMember(memberId)) {
      Taro.showToast({ title: '已移除', icon: 'none' })
    }
  }

  return (
    <PageShell title='家庭共享' subtitle='当前家庭最多支持 2 位成员' customNavbar>
      <ErrorView text={error} />
      <StickerCard className='share-card'>
        {members.map((member) => (
          <View className='share-member-row' key={member.id}>
            <View className='share-member-icon'>
              <Icon name='users-round' size={18} />
            </View>
            <View className='share-member-main'>
              <Text className='card-title'>{member.displayName ?? member.userId}</Text>
              <Text className='card-subtitle'>{relationLabel(member.relation)}</Text>
            </View>
            <Button className='outline-button danger' onClick={() => remove(member.id)}>移除</Button>
          </View>
        ))}
        {members.length === 0 && <Text className='share-empty'>还没有共享成员</Text>}
      </StickerCard>
      <StickerCard className='share-card'>
        <View className='share-form-head'>
          <View className='share-member-icon'>
            <Icon name='user-round-plus' size={18} />
          </View>
          <View>
            <Text className='card-title'>邀请家庭成员</Text>
            <Text className='card-subtitle'>添加后可共同查看班级、课表和费用。</Text>
          </View>
        </View>
        <FieldLabel label='成员手机号' />
        <Input className='share-input' value={phone} type='number' placeholder='请输入手机号' onInput={(event) => setPhone(event.detail.value)} />
        <FieldLabel label='关系' />
        <Picker mode='selector' range={relations.map(relationLabel)} value={relations.indexOf(relation)} onChange={(event) => setRelation(relations[Number(event.detail.value)])}>
          <View className='picker-field'>{relationLabel(relation)}</View>
        </Picker>
        <Button className='share-submit' loading={isMutating} onClick={submit}>添加成员</Button>
      </StickerCard>
    </PageShell>
  )
}

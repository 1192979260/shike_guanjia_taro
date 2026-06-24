import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { Button, Input, Picker, Text, View } from '@tarojs/components'
import { ErrorView, Icon, PageShell, StickerCard } from '@/components'
import type { FamilyRelation } from '@/models'
import { useAuthStore } from '@/store/auth-store'
import { useFamilyStore } from '@/store/family-store'
import { relationLabel } from '@/utils/format'
import './index.scss'

const relations: FamilyRelation[] = ['mother', 'father']

export default function FamilySharingPage() {
  const user = useAuthStore((state) => state.user)
  const loadFamily = useFamilyStore((state) => state.loadFamily)
  const members = useFamilyStore((state) => state.members)
  const error = useFamilyStore((state) => state.error)
  const addMember = useFamilyStore((state) => state.addMember)
  const removeMember = useFamilyStore((state) => state.removeMember)
  const isMutating = useFamilyStore((state) => state.isMutating)
  const [phone, setPhone] = useState('')
  const [relation, setRelation] = useState<FamilyRelation>('father')
  const currentRelation = user?.relation ?? members.find((member) => member.userId === user?.id)?.relation ?? 'mother'
  const suggestedRelation: FamilyRelation = currentRelation === 'father' ? 'mother' : 'father'

  useEffect(() => {
    loadFamily()
  }, [loadFamily])

  useEffect(() => {
    setRelation(suggestedRelation)
  }, [suggestedRelation])

  const submit = async () => {
    const ok = await addMember(phone, relation)
    if (ok) {
      setPhone('')
      Taro.showToast({ title: '已添加家庭成员', icon: 'none' })
    }
  }

  const remove = async (memberId: string) => {
    const member = members.find((item) => item.id === memberId)
    const isPending = member?.status === 'pending'
    const result = await Taro.showModal({
      title: isPending ? '解除邀请' : '移除家庭成员',
      content: isPending ? '解除后，该手机号注册时将不再加入当前家庭。' : '移除后该成员的活跃会话会失效。'
    })
    if (result.confirm && await removeMember(memberId)) {
      Taro.showToast({ title: isPending ? '已解除邀请' : '已移除', icon: 'none' })
    }
  }

  return (
    <PageShell title='家庭共享' subtitle='当前家庭最多支持 2 位成员' customNavbar className='family-sharing-page'>
      <ErrorView text={error} />
      <StickerCard className='share-card form-section form-section-members'>
        <SectionHeader title='共享成员' />
        {members.map((member) => (
          <View className='share-member-row' key={member.id}>
            <View className='share-member-icon'>
              <Icon name='users-round' size={18} />
            </View>
            <View className='share-member-main'>
              <Text className='card-title'>{member.phone ?? member.displayName ?? member.userId}</Text>
              <View className='member-meta-row'>
                <Text className='card-subtitle'>{relationLabel(member.relation)}</Text>
                <Text className={`member-status ${member.status === 'pending' ? 'member-status-pending' : 'member-status-active'}`}>
                  {member.status === 'pending' ? '邀请中' : '已加入'}
                </Text>
              </View>
            </View>
            {member.userId !== user?.id && <Button className='outline-button danger' onClick={() => remove(member.id)}>{member.status === 'pending' ? '解除' : '移除'}</Button>}
          </View>
        ))}
        {members.length === 0 && <Text className='share-empty'>还没有共享成员</Text>}
      </StickerCard>
      <StickerCard className='share-card form-section form-section-invite'>
        <SectionHeader icon='user-round-plus' title='邀请家庭成员' />
        <View className='share-form-field form-field-lifted'>
          <Text className='floating-label'>成员手机号</Text>
          <View className='field-icon'>
            <Icon name='phone' size={18} />
          </View>
          <Input className='share-input' value={phone} type='number' placeholder='请输入手机号' placeholderClass='field-placeholder' onInput={(event) => setPhone(event.detail.value)} />
        </View>
        <Picker mode='selector' range={relations.map(relationLabel)} value={relations.indexOf(relation)} onChange={(event) => setRelation(relations[Number(event.detail.value)])}>
          <View className='picker-field form-field-lifted'>
            <Text className='floating-label'>关系</Text>
            <View className='field-icon'>
              <Icon name='users-round' size={18} />
            </View>
            <Text>{relationLabel(relation)}</Text>
            <Icon name='chevron-down' size={16} className='select-arrow' />
          </View>
        </Picker>
        <Button className='share-submit' loading={isMutating} onClick={submit}>添加成员</Button>
      </StickerCard>
    </PageShell>
  )
}

function SectionHeader({ icon, title }: { icon?: string; title: string }) {
  return (
    <View className='form-section-header'>
      {icon && <View className='sticker-icon'>
        <Icon name={icon} size={20} className='line-icon' />
      </View>}
      <Text>{title}</Text>
    </View>
  )
}

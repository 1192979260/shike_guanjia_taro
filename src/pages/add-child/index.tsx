import { useEffect, useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Button, Image, Input, Text, View } from '@tarojs/components'
import { FieldLabel, Icon, PageShell } from '@/components'
import type { ChildColor, ChildGender } from '@/models'
import { useChildStore } from '@/store/child-store'
import { CHILD_COLOR_OPTIONS, DEFAULT_CHILD_COLOR } from '@/utils/child-theme'
import './index.scss'

const boyAvatar = require('../../assets/images/boy.jpg') as string
const girlAvatar = require('../../assets/images/girl.jpg') as string
const genderOptions: Array<{ label: string; value: ChildGender; icon: string }> = [
  { label: '小王子', value: 'male', icon: 'mars' },
  { label: '小公主', value: 'female', icon: 'venus' }
]
const colorOptions: readonly ChildColor[] = CHILD_COLOR_OPTIONS
const defaultColor = DEFAULT_CHILD_COLOR

export default function AddChildPage() {
  const router = useRouter()
  const childId = router.params.childId
  const fromLogin = router.params.from === 'login'
  const isEdit = Boolean(childId)
  const children = useChildStore((state) => state.children)
  const loadChildren = useChildStore((state) => state.loadChildren)
  const addChild = useChildStore((state) => state.addChild)
  const updateChild = useChildStore((state) => state.updateChild)
  const isLoading = useChildStore((state) => state.isLoading)
  const editingChild = children.find((child) => child.id === childId)
  const [name, setName] = useState('')
  const [gender, setGender] = useState<ChildGender | undefined>('male')
  const [color, setColor] = useState<ChildColor>(defaultColor)
  const [age, setAge] = useState('')

  useEffect(() => {
    if (isEdit) loadChildren()
  }, [isEdit, loadChildren])

  useEffect(() => {
    if (!editingChild) return
    setName(editingChild.name)
    setGender(editingChild.gender ?? undefined)
    setColor(colorOptions.includes(editingChild.color as ChildColor) ? editingChild.color as ChildColor : defaultColor)
    setAge(editingChild.age === undefined || editingChild.age === null ? '' : String(editingChild.age))
  }, [editingChild])

  const showAvatarComingSoon = () => {
    Taro.showToast({ title: '头像上传功能正在开发中', icon: 'none' })
  }

  const goHome = () => {
    Taro.reLaunch({ url: '/pages/home/index' })
  }

  const handleBack = () => {
    if (fromLogin) {
      goHome()
      return
    }
    Taro.navigateBack()
  }

  const submit = async () => {
    if (!name.trim()) {
      Taro.showToast({ title: '姓名不能为空', icon: 'none' })
      return
    }
    if (!gender) {
      Taro.showToast({ title: '请选择宝贝性别', icon: 'none' })
      return
    }
    const ageNumber = age ? Number(age) : undefined
    if (ageNumber !== undefined && (ageNumber < 0 || ageNumber > 18)) {
      Taro.showToast({ title: '年龄需在 0 到 18 岁之间', icon: 'none' })
      return
    }
    if (isEdit) {
      if (!editingChild) {
        Taro.showToast({ title: '未找到宝贝资料', icon: 'none' })
        return
      }
      const updated = await updateChild({ ...editingChild, name: name.trim(), gender, color, age: ageNumber ?? null })
      if (updated) {
        Taro.showToast({ title: '已保存宝贝', icon: 'none' })
        Taro.navigateBack()
      }
      return
    }
    const child = await addChild(name.trim(), ageNumber, gender, color)
    if (child) {
      Taro.showToast({ title: '已添加宝贝', icon: 'none' })
      if (fromLogin) {
        goHome()
        return
      }
      Taro.navigateBack()
    }
  }

  const avatarSrc = editingChild?.avatarUrl || (gender === 'female' ? girlAvatar : boyAvatar)

  return (
    <PageShell title={isEdit ? '编辑宝贝' : '添加宝贝'} customNavbar className='add-child-page' onBack={handleBack}>
      <View className='add-child-avatar-section'>
        <View className='add-child-avatar-frame' style={{ borderColor: color }} onClick={showAvatarComingSoon}>
          <Image className='add-child-avatar-image' src={avatarSrc} mode='aspectFill' />
          <View className='add-child-camera-badge'>
            <Icon name='camera' size={22} />
          </View>
        </View>
        <Text className='add-child-avatar-note'>点击更换宝贝头像</Text>
      </View>

      <View className='add-child-form'>
        <View className='add-child-field'>
          <FieldLabel label='宝贝姓名' />
          <View className='add-child-input-wrap'>
            <Icon name='smile' size={22} className='add-child-field-icon' />
            <Input className='add-child-input' value={name} maxlength={50} placeholder='请输入宝贝昵称' onInput={(event) => setName(event.detail.value)} />
          </View>
        </View>

        <View className='add-child-field'>
          <FieldLabel label='宝贝年龄' />
          <View className='add-child-input-wrap'>
            <Icon name='cake' size={22} className='add-child-field-icon' />
            <Input className='add-child-input' value={age} type='number' placeholder='请输入宝贝年龄' onInput={(event) => setAge(event.detail.value)} />
            <Text className='add-child-age-unit'>岁</Text>
          </View>
        </View>

        <FieldLabel label='性别' />
        <View className='add-child-gender-row'>
          {genderOptions.map((option) => (
            <View
              key={option.value}
              className={`add-child-gender-option ${gender === option.value ? 'add-child-gender-option-active' : ''}`}
              onClick={() => setGender(option.value)}
            >
              <Icon name={option.icon} size={20} className='add-child-gender-icon' />
              <Text>{option.label}</Text>
            </View>
          ))}
        </View>

        <FieldLabel label='标志色' />
        <View className='add-child-color-row'>
          {colorOptions.map((option) => (
            <View
              key={option}
              className={`add-child-color-option ${color === option ? 'add-child-color-option-active' : ''}`}
              onClick={() => setColor(option)}
            >
              <View className='add-child-color-swatch' style={{ background: option }} />
            </View>
          ))}
        </View>
      </View>

      <View className='add-child-tip'>
        <Icon name='sparkles' size={28} className='add-child-tip-icon' />
        <View className='add-child-tip-copy'>
          <Text className='add-child-tip-title'>{isEdit ? '资料会同步到课程筛选' : '准备好了吗？'}</Text>
          <Text className='add-child-tip-text'>{isEdit ? '保存后，首页、课表和班级里的宝贝信息会一起更新。' : '添加成功后，就可以为宝贝规划课程进度。'}</Text>
        </View>
      </View>

      <Button className='add-child-submit' loading={isLoading} onClick={submit}>
        <Text>保存</Text>
        <Icon name='check-circle' size={20} className='add-child-submit-icon' />
      </Button>
    </PageShell>
  )
}

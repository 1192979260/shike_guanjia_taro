import { useEffect, useMemo, useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Button, Input, Picker, Text, View } from '@tarojs/components'
import { DatePickerModal, ErrorView, Icon, PageShell, SoftChip, StickerCard, TimePickerModal } from '@/components'
import { defaultRecurringRule, type Lesson, type LessonTimeSlot, type TrainingClass } from '@/models'
import { classService, type ClassPayload } from '@/services/class-service'
import { lessonService } from '@/services/lesson-service'
import { useChildStore } from '@/store/child-store'
import { useClassStore } from '@/store/class-store'
import { useReminderStore } from '@/store/reminder-store'
import { CLASS_ICON_OPTIONS, DEFAULT_CLASS_ICON, classIconLabel, classIconName, classIconPickerStyle } from '@/utils/class-icons'
import { parseLocalDateTime, toLocalIso, todayInputValue, toTimestamp } from '@/utils/date'
import { isLessonActionable } from '@/utils/lesson-flow'
import './index.scss'

const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const defaultSlot = (dayOfWeek: number): LessonTimeSlot => ({
  dayOfWeek,
  startHour: 10,
  startMinute: 30,
  endHour: 12,
  endMinute: 0
})

const clockText = (hour: number, minute: number) => `${`${hour}`.padStart(2, '0')}:${`${minute}`.padStart(2, '0')}`
const slotStartText = (slot: LessonTimeSlot) => clockText(slot.startHour, slot.startMinute)
const slotEndText = (slot: LessonTimeSlot) => clockText(slot.endHour, slot.endMinute)
const inputDate = (value: Date | string) => {
  const date = typeof value === 'string' ? parseLocalDateTime(value) : value
  return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, '0')}-${`${date.getDate()}`.padStart(2, '0')}`
}
const displayDate = (value: string) => {
  const [year, month, day] = value.split('-').map(Number)
  return `${year}年${month}月${day}日`
}
const combineDateAndSlot = (dateValue: string, slot: LessonTimeSlot) => {
  const [year, month, day] = dateValue.split('-').map(Number)
  return new Date(year, month - 1, day, slot.startHour, slot.startMinute)
}
const firstMatchingLessonTime = (dateValue: string, slots: LessonTimeSlot[]) => {
  const sortedSlots = [...slots].sort((a, b) => a.dayOfWeek - b.dayOfWeek || (a.startHour * 60 + a.startMinute) - (b.startHour * 60 + b.startMinute))
  const [year, month, day] = dateValue.split('-').map(Number)
  const start = new Date(year, month - 1, day)
  for (let offset = 0; offset < 7; offset += 1) {
    const candidate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset)
    const dayOfWeek = candidate.getDay()
    const slot = sortedSlots.find((item) => item.dayOfWeek === dayOfWeek)
    if (slot) return toLocalIso(combineDateAndSlot(inputDate(candidate), slot))
  }
  return toLocalIso(combineDateAndSlot(dateValue, sortedSlots[0]))
}
const nearestSubscribableLesson = (lessons: Lesson[]) =>
  lessons
    .filter((lesson) => isLessonActionable(lesson) && toTimestamp(lesson.scheduledDate) > Date.now())
    .sort((a, b) => toTimestamp(a.scheduledDate) - toTimestamp(b.scheduledDate))[0]

export default function ClassFormPage() {
  const router = useRouter()
  const mode = (router.params.mode ?? 'create') as 'create' | 'edit' | 'renew'
  const classId = router.params.classId
  const children = useChildStore((state) => state.children)
  const loadChildren = useChildStore((state) => state.loadChildren)
  const classes = useClassStore((state) => state.classes)
  const addClass = useClassStore((state) => state.addClass)
  const updateClass = useClassStore((state) => state.updateClass)
  const updateScheduleRule = useClassStore((state) => state.updateScheduleRule)
  const renewClass = useClassStore((state) => state.renewClass)
  const subscribeLessonReminders = useReminderStore((state) => state.subscribeLessonReminders)
  const [initial, setInitial] = useState<TrainingClass | undefined>(classes.find((item) => item.id === classId))
  const [childId, setChildId] = useState('')
  const [institutionName, setInstitutionName] = useState('')
  const [courseName, setCourseName] = useState('')
  const [icon, setIcon] = useState(DEFAULT_CLASS_ICON)
  const [iconPickerOpen, setIconPickerOpen] = useState(false)
  const [teacherName, setTeacherName] = useState('')
  const [teacherPhone, setTeacherPhone] = useState('')
  const [totalHours, setTotalHours] = useState('20')
  const [historicalUsedHours, setHistoricalUsedHours] = useState('0')
  const [totalFee, setTotalFee] = useState('')
  const [startDate, setStartDate] = useState(todayInputValue())
  const [datePickerOpen, setDatePickerOpen] = useState(false)
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([6])
  const [timeSlots, setTimeSlots] = useState<Record<number, LessonTimeSlot>>({ 6: defaultSlot(6) })
  const [timePickerTarget, setTimePickerTarget] = useState<{ day: number; pickStart: boolean }>()
  const [error, setError] = useState<string>()
  const isRenew = mode === 'renew'
  const title = mode === 'edit' ? '编辑班级' : mode === 'renew' ? '续班' : '新建班级'
  const childIndex = useMemo(() => Math.max(0, children.findIndex((child) => child.id === childId)), [children, childId])
  const timePickerSlot = timePickerTarget ? timeSlots[timePickerTarget.day] ?? defaultSlot(timePickerTarget.day) : undefined

  useEffect(() => {
    loadChildren()
  }, [loadChildren])

  useEffect(() => {
    Taro.setNavigationBarTitle({ title })
  }, [title])

  useEffect(() => {
    if (!classId || initial) return
    classService.getClass(classId).then(setInitial).catch((err) => setError(err instanceof Error ? err.message : '加载班级失败'))
  }, [classId, initial])

  useEffect(() => {
    if (children.length > 0 && !childId) setChildId(children[0].id)
  }, [children, childId])

  useEffect(() => {
    if (!initial) return
    setChildId(initial.childId)
    setInstitutionName(initial.institutionName)
    setCourseName(initial.courseName)
    setIcon(classIconName(initial.icon))
    setTeacherName(initial.teacherName ?? '')
    setTeacherPhone(initial.teacherPhone ?? '')
    setTotalHours(String(initial.totalHours))
    setHistoricalUsedHours(mode === 'renew' ? '0' : String(initial.historicalUsedHours ?? initial.usedHours))
    setTotalFee(String(Math.round(initial.totalFee)))
    setStartDate(inputDate(initial.startTime))
    const days = initial.recurringRule.daysOfWeek.length > 0 ? initial.recurringRule.daysOfWeek : [6]
    setDaysOfWeek([...days].sort())
    const nextSlots: Record<number, LessonTimeSlot> = {}
    if (initial.recurringRule.timeSlots.length > 0) {
      initial.recurringRule.timeSlots.forEach((slot) => {
        nextSlots[slot.dayOfWeek] = slot
      })
    } else {
      const start = parseLocalDateTime(initial.startTime)
      days.forEach((day) => {
        nextSlots[day] = {
          dayOfWeek: day,
          startHour: start.getHours(),
          startMinute: start.getMinutes(),
          endHour: start.getHours() + 1,
          endMinute: start.getMinutes()
        }
      })
    }
    setTimeSlots(nextSlots)
  }, [initial, mode])

  const buildPayload = (): ClassPayload => {
    const slots = daysOfWeek.map((day) => timeSlots[day] ?? defaultSlot(day))
    const trimmedInstitutionName = institutionName.trim()
    const trimmedCourseName = courseName.trim()
    return {
      childId,
      institutionName: trimmedInstitutionName,
      className: trimmedCourseName || trimmedInstitutionName || '未命名班级',
      courseName: trimmedCourseName,
      icon,
      teacherName: teacherName.trim() || null,
      teacherPhone: teacherPhone.trim() || null,
      totalHours: Number(totalHours),
      historicalUsedHours: Number(historicalUsedHours),
      usedHours: Number(historicalUsedHours),
      totalFee: Number(totalFee),
      startTime: firstMatchingLessonTime(startDate, slots),
      recurringRule: {
        ...defaultRecurringRule(),
        type: 'weekly',
        daysOfWeek,
        timeSlots: slots
      }
    }
  }

  const toggleDay = (day: number) => {
    if (daysOfWeek.includes(day)) {
      const nextDays = daysOfWeek.filter((item) => item !== day)
      setDaysOfWeek(nextDays)
      setTimeSlots((prev) => {
        const next = { ...prev }
        delete next[day]
        return next
      })
      return
    }
    setDaysOfWeek([...daysOfWeek, day].sort())
    setTimeSlots((prev) => ({ ...prev, [day]: prev[day] ?? defaultSlot(day) }))
  }

  const openTimePicker = (day: number, pickStart: boolean) => {
    setTimePickerTarget({ day, pickStart })
  }

  const closeTimePicker = () => {
    setTimePickerTarget(undefined)
  }

  const confirmTimePicker = (hour: number, minute: number) => {
    if (!timePickerTarget) return
    const slot = timeSlots[timePickerTarget.day] ?? defaultSlot(timePickerTarget.day)
    setTimeSlots((prev) => ({
      ...prev,
      [timePickerTarget.day]: timePickerTarget.pickStart
        ? { ...slot, startHour: hour, startMinute: minute }
        : { ...slot, endHour: hour, endMinute: minute }
    }))
    closeTimePicker()
  }

  const addNextWeekdaySlot = () => {
    const day = weekdays.findIndex((_, index) => !daysOfWeek.includes(index))
    if (day < 0) {
      Taro.showToast({ title: '一周 7 天都已经添加了', icon: 'none' })
      return
    }
    setDaysOfWeek([...daysOfWeek, day].sort())
    setTimeSlots((prev) => ({ ...prev, [day]: defaultSlot(day) }))
  }

  const submit = async () => {
    const payload = buildPayload()
    if (!childId || !institutionName.trim() || !courseName.trim()) {
      Taro.showToast({ title: '请完整填写孩子、机构和课程', icon: 'none' })
      return
    }
    if (Number(totalHours) <= 0 || Number(totalFee) < 0) {
      Taro.showToast({ title: '请检查课时和费用', icon: 'none' })
      return
    }
    if (Number(historicalUsedHours) < 0 || Number(historicalUsedHours) > Number(totalHours)) {
      Taro.showToast({ title: '历史已消耗课时必须在 0 到总课时之间', icon: 'none' })
      return
    }
    if (daysOfWeek.length === 0) {
      Taro.showToast({ title: '请至少选择一个每周上课日', icon: 'none' })
      return
    }
    for (const slot of daysOfWeek.map((day) => timeSlots[day] ?? defaultSlot(day))) {
      const startMinutes = slot.startHour * 60 + slot.startMinute
      const endMinutes = slot.endHour * 60 + slot.endMinute
      if (endMinutes <= startMinutes) {
        Taro.showToast({ title: `${weekdays[slot.dayOfWeek]}结束时间必须晚于开始时间`, icon: 'none' })
        return
      }
    }
    try {
      let createdClassId: string | undefined
      let createdNearestLesson: Lesson | undefined
      if (mode === 'renew' && classId) {
        await renewClass(classId, Number(totalHours), Number(totalFee))
      } else if (mode === 'edit' && classId) {
        await updateClass(classId, payload)
        const originalDays = initial?.recurringRule.daysOfWeek.join(',') ?? ''
        const nextDays = payload.recurringRule.daysOfWeek.join(',')
        const originalSlots = JSON.stringify(initial?.recurringRule.timeSlots ?? [])
        const nextSlots = JSON.stringify(payload.recurringRule.timeSlots)
        const scheduleChanged = initial?.startTime !== payload.startTime || originalDays !== nextDays || originalSlots !== nextSlots
        if (scheduleChanged) {
          await updateScheduleRule(classId, {
            startTime: payload.startTime,
            recurringRule: payload.recurringRule
          })
        }
      } else {
        const created = await addClass(payload)
        createdClassId = created.id
        const createdLessons = await lessonService.getClassLessons(created.id).catch(() => [])
        createdNearestLesson = nearestSubscribableLesson(createdLessons)
      }
      Taro.showToast({ title: '太棒了！课程已开启', icon: 'none' })
      if (createdClassId && createdNearestLesson) {
        const confirmed = await Taro.showModal({
          title: '开启上课提醒',
          content: '是否需要为这个班最近一节课订阅微信提醒？',
          confirmText: '订阅提醒',
          cancelText: '稍后再说'
        })
        if (confirmed.confirm) {
          const ok = await subscribeLessonReminders([createdNearestLesson])
          Taro.showToast({
            title: ok ? '已订阅最近一节课提醒' : useReminderStore.getState().error ?? '订阅提醒失败',
            icon: 'none'
          })
        }
      }
      Taro.navigateBack()
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存班级失败')
    }
  }

  return (
    <PageShell title={title} customNavbar className='class-form-page'>
      <ErrorView text={error} />
      <StickerCard className='form-section form-section-basic'>
        <SectionHeader icon='school' title='基本信息' />
        {children.length > 0 && (isRenew ? (
          <View className='form-field picker-field form-field-lifted form-field-disabled with-label'>
            <Text className='floating-label'>所属宝贝</Text>
            <View className='field-icon field-icon-child'>
              <Icon name='baby' size={18} />
            </View>
            <Text>{children[childIndex]?.name ?? '请选择宝贝'}</Text>
          </View>
        ) : (
          <Picker mode='selector' range={children.map((child) => child.name)} value={childIndex} onChange={(event) => setChildId(children[Number(event.detail.value)]?.id)}>
            <View className='form-field picker-field form-field-lifted with-label'>
              <Text className='floating-label'>所属宝贝</Text>
              <View className='field-icon field-icon-child'>
                <Icon name='baby' size={18} />
              </View>
              <Text>{children[childIndex]?.name ?? '请选择宝贝'}</Text>
              <Icon name='chevron-down' size={16} className='select-arrow' />
            </View>
          </Picker>
        ))}
        <Field icon='building' label='机构名称' value={institutionName} setValue={setInstitutionName} disabled={isRenew} />
        <Field icon='palette' label='课程名称' value={courseName} setValue={setCourseName} disabled={isRenew} />
        <View className={`icon-picker-field ${isRenew ? 'icon-picker-field-disabled' : ''}`} onClick={() => {
          if (!isRenew) setIconPickerOpen(true)
        }}>
          <Text className='floating-label'>课程图标</Text>
          <View className='selected-class-icon' style={classIconPickerStyle(icon)}>
            <Icon name={classIconName(icon)} size={22} />
          </View>
          <View className='icon-picker-copy'>
            <Text className='icon-picker-title'>{classIconLabel(icon)}</Text>
            <Text className='icon-picker-subtitle'>选择一个和课程匹配的图标</Text>
          </View>
          {!isRenew && <Icon name='chevron-right' size={18} className='select-arrow' />}
        </View>
        <Field icon='person' label='老师姓名（选填）' value={teacherName} setValue={setTeacherName} disabled={isRenew} />
        <Field icon='phone' label='老师电话（选填）' value={teacherPhone} setValue={setTeacherPhone} type='number' disabled={isRenew} />
      </StickerCard>
      <StickerCard className='form-section form-section-budget'>
        <SectionHeader icon='fee' title='课时与费用' />
        <View className='two-column lesson-fee-fields'>
          <Field icon='clock' label='总课时' value={totalHours} setValue={setTotalHours} type='number' compact />
          <Field icon='yen' label='总费用' value={totalFee} setValue={setTotalFee} type='digit' compact />
        </View>
        {mode !== 'renew' && <Field icon='history' label='历史已消耗课时' value={historicalUsedHours} setValue={setHistoricalUsedHours} type='number' />}
        <Text className='form-note'>{isRenew ? '续班只更新课时与费用，孩子、机构、课程和固定排课保持不变。' : '仅用于初始化剩余课时，不生成本月课次，也不计入本月消费。补打卡请按实际上课日期录入。'}</Text>
      </StickerCard>
      {!isRenew && (
        <StickerCard className='form-section form-section-schedule'>
          <SectionHeader icon='repeat' title='开课与排课' />
          <View className='date-row' onClick={() => setDatePickerOpen(true)}>
            <View className='sticker-icon sticker-icon-sage'>
              <Icon name='calendar-days' size={22} className='line-icon' />
            </View>
            <View>
              <Text className='date-title'>第一节课日期</Text>
              <Text className='date-value'>{displayDate(startDate)}</Text>
            </View>
            <Icon name='chevron-right' size={18} className='chevron-icon' />
          </View>
          <View className='weekday-row'>
            {weekdays.map((day, index) => (
              <SoftChip key={day} label={day} active={daysOfWeek.includes(index)} onClick={() => toggleDay(index)} />
            ))}
          </View>
          {daysOfWeek.map((day) => {
            const slot = timeSlots[day] ?? defaultSlot(day)
            return (
              <View key={day} className='time-slot-card'>
                <View className='time-slot-title-row'>
                  <Icon name='clock-3' size={18} className='time-slot-icon' />
                  <Text className='time-slot-title'>{weekdays[day]}</Text>
                </View>
                <View className='two-column'>
                  <View className='time-button' onClick={() => openTimePicker(day, true)}>
                    <Text>开始</Text>
                    <Text>{slotStartText(slot)}</Text>
                  </View>
                  <View className='time-button' onClick={() => openTimePicker(day, false)}>
                    <Text>结束</Text>
                    <Text>{slotEndText(slot)}</Text>
                  </View>
                </View>
              </View>
            )
          })}
          <Button className='add-time-button' onClick={addNextWeekdaySlot}>
            <Icon name='plus' size={16} className='button-plus' />
            <Text>添加上课时间点</Text>
          </Button>
        </StickerCard>
      )}
      <Button className='submit-class-button' onClick={submit}>
        <Icon name='sparkles' size={18} className='sparkle-icon' />
        <Text>{isRenew ? '确认续班' : '完成并开启课程'}</Text>
      </Button>
      <View className='submit-note'>
        <Icon name='badge-check' size={18} className='verified-icon' />
        <Text>{isRenew ? '确认后，系统将按原排课规则同步续班后的课程计划' : '开启后，系统将自动为课程计划预留日历入口'}</Text>
      </View>
      {!isRenew && <DatePickerModal open={datePickerOpen} value={startDate} onChange={setStartDate} onClose={() => setDatePickerOpen(false)} />}
      {!isRenew && iconPickerOpen && (
        <View className='class-icon-modal-scrim' onClick={() => setIconPickerOpen(false)}>
          <View className='class-icon-modal' onClick={(event) => event.stopPropagation()}>
            <View className='class-icon-modal-header'>
              <Text className='class-icon-modal-title'>选择课程图标</Text>
              <View className='class-icon-close' onClick={() => setIconPickerOpen(false)}>
                <Icon name='x' size={20} />
              </View>
            </View>
            <View className='class-icon-grid'>
              {CLASS_ICON_OPTIONS.map((item) => {
                const selected = item.value === classIconName(icon)
                return (
                  <View
                    key={item.value}
                    className={`class-icon-option ${selected ? 'class-icon-option-selected' : ''}`}
                    style={classIconPickerStyle(item.value)}
                    onClick={() => {
                      setIcon(item.value)
                      setIconPickerOpen(false)
                    }}
                  >
                    <View className='class-icon-option-mark'>
                      <Icon name={item.value} size={28} />
                    </View>
                    <Text className='class-icon-option-label'>{item.label}</Text>
                    {selected && (
                      <View className='class-icon-check'>
                        <Icon name='check' size={13} />
                      </View>
                    )}
                  </View>
                )
              })}
            </View>
          </View>
        </View>
      )}
      {!isRenew && (
        <TimePickerModal
          open={Boolean(timePickerTarget && timePickerSlot)}
          hour={timePickerTarget?.pickStart ? timePickerSlot?.startHour ?? 10 : timePickerSlot?.endHour ?? 12}
          minute={timePickerTarget?.pickStart ? timePickerSlot?.startMinute ?? 30 : timePickerSlot?.endMinute ?? 0}
          onConfirm={confirmTimePicker}
          onClose={closeTimePicker}
        />
      )}
    </PageShell>
  )
}

function SectionHeader({ icon, title }: { icon: string; title: string }) {
  return (
    <View className='form-section-header'>
      <View className='sticker-icon sticker-icon-primary'>
        <Icon
          name={icon === 'school' ? 'graduation-cap' : icon === 'fee' ? 'wallet-cards' : icon === 'repeat' ? 'refresh-cw' : 'book-open'}
          size={20}
          className='line-icon'
        />
      </View>
      <Text>{title}</Text>
    </View>
  )
}

function Field({ icon, label, value, setValue, type = 'text', compact = false, disabled = false }: { icon: string; label: string; value: string; setValue: (value: string) => void; type?: 'text' | 'number' | 'digit'; compact?: boolean; disabled?: boolean }) {
  const [focused, setFocused] = useState(false)
  const lifted = focused || value.length > 0

  return (
    <View className={`form-field ${compact ? 'form-field-compact' : ''} ${focused && !disabled ? 'form-field-active' : ''} ${lifted ? 'form-field-lifted' : ''} ${disabled ? 'form-field-disabled' : ''}`}>
      {lifted && <Text className='floating-label'>{label}</Text>}
      <View className={`field-icon field-icon-${icon}`}>
        <Icon
          name={
            icon === 'building'
              ? 'building-2'
              : icon === 'groups'
                ? 'users-round'
                : icon === 'palette'
                  ? 'palette'
                  : icon === 'person'
                    ? 'user-round'
                    : icon === 'phone'
                      ? 'phone'
                      : icon === 'clock'
                        ? 'clock-3'
                        : icon === 'history'
                          ? 'history'
                          : 'credit-card'
          }
          size={18}
        />
      </View>
      <Input
        value={value}
        type={type}
        placeholder={lifted ? '' : label}
        placeholderClass='field-placeholder'
        disabled={disabled}
        onFocus={() => {
          if (!disabled) setFocused(true)
        }}
        onBlur={() => setFocused(false)}
        onInput={(event) => {
          if (!disabled) setValue(event.detail.value)
        }}
      />
    </View>
  )
}

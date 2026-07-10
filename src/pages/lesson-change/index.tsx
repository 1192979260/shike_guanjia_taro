import { useEffect, useMemo, useState } from 'react'
import Taro, { useDidShow, usePullDownRefresh, useRouter } from '@tarojs/taro'
import { Button, Input, ScrollView, Text, View } from '@tarojs/components'
import { DatePickerModal, ErrorView, Icon, SoftChip, TimePickerModal, useCustomNavTop } from '@/components'
import type { Lesson, TrainingClass } from '@/models'
import { classService } from '@/services/class-service'
import { lessonChangeService } from '@/services/lesson-change-service'
import { useClassStore } from '@/store/class-store'
import { useDataSyncStore } from '@/store/data-sync-store'
import { useLessonStore } from '@/store/lesson-store'
import { formatTimeRange, isoFromDateAndTime, parseLocalDateTime, toTimestamp } from '@/utils/date'
import { isLessonActionable, lessonDisplayStatus } from '@/utils/lesson-flow'
import './index.scss'

type ChangeType = 'leave' | 'reschedule' | 'postpone'

const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const reasons = ['孩子原因', '老师原因', '机构调课', '节假日', '其他']

const pad = (value: number) => `${value}`.padStart(2, '0')

const dateInputValue = (value?: string | null) => {
  const date = value ? parseLocalDateTime(value) : new Date()
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const timeInputValue = (value?: string | null) => {
  const date = value ? parseLocalDateTime(value) : new Date()
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const addDaysInputValue = (value: string, days: number) => {
  const date = parseLocalDateTime(`${value}T00:00:00.000`)
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const parseClock = (value: string) => {
  const [hour = '0', minute = '0'] = value.split(':')
  return { hour: Number(hour), minute: Number(minute) }
}

const displayDate = (value: string) => {
  const date = parseLocalDateTime(`${value}T00:00:00.000`)
  return `${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}）`
}

const displayLesson = (lesson?: Lesson) => {
  if (!lesson) return '暂无可选课次'
  const date = parseLocalDateTime(lesson.scheduledDate)
  return `${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}） ${formatTimeRange(lesson.scheduledDate, lesson.scheduledEndDate)}`
}

const statusText = (lesson: Lesson) => {
  return lessonDisplayStatus(lesson)
}

export default function LessonChangePage() {
  const router = useRouter()
  const customNavTop = useCustomNavTop()
  const classId = router.params.classId
  const initialLessonId = router.params.lessonId
  const classes = useClassStore((state) => state.classes)
  const upsertClass = useClassStore((state) => state.upsertClass)
  const lessons = useLessonStore((state) => state.lessons)
  const loadClassLessons = useLessonStore((state) => state.loadClassLessons)
  const refreshVersion = useDataSyncStore((state) => state.refreshVersion)
  const [cls, setCls] = useState<TrainingClass | undefined>(classes.find((item) => item.id === classId))
  const [selectedLessonId, setSelectedLessonId] = useState(initialLessonId)
  const [changeType, setChangeType] = useState<ChangeType>('leave')
  const [reason, setReason] = useState(reasons[0])
  const [newDate, setNewDate] = useState(dateInputValue())
  const [newStart, setNewStart] = useState('17:30')
  const [newEnd, setNewEnd] = useState('18:30')
  const [description, setDescription] = useState('')
  const [selectingLesson, setSelectingLesson] = useState(false)
  const [datePickerOpen, setDatePickerOpen] = useState(false)
  const [timePickerTarget, setTimePickerTarget] = useState<'start' | 'end'>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const timePickerValue = parseClock(timePickerTarget === 'end' ? newEnd : newStart)

  const classLessons = useMemo(
    () => lessons
      .filter((lesson) => lesson.classId === classId)
      .sort((a, b) => toTimestamp(a.scheduledDate) - toTimestamp(b.scheduledDate)),
    [lessons, classId]
  )

  const selectableLessons = useMemo(
    () => classLessons.filter((lesson) => isLessonActionable(lesson)),
    [classLessons]
  )

  const selectedLesson = useMemo(
    () => classLessons.find((lesson) => lesson.id === selectedLessonId) ?? selectableLessons[0],
    [classLessons, selectableLessons, selectedLessonId]
  )

  const loadData = async () => {
    if (!classId) return
    try {
      const latest = await classService.getClass(classId)
      setCls(latest)
      upsertClass(latest)
      await loadClassLessons(classId)
      setError(undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载课次失败')
    }
  }

  useEffect(() => {
    loadData()
  }, [classId])

  useDidShow(() => {
    loadData()
  })

  useEffect(() => {
    if (!classId) return
    loadData()
  }, [classId, refreshVersion])

  usePullDownRefresh(() => {
    loadData().finally(() => {
      Taro.stopPullDownRefresh()
    })
  })

  useEffect(() => {
    if (!selectedLesson) return
    setSelectedLessonId(selectedLesson.id)
    const originalDate = dateInputValue(selectedLesson.scheduledDate)
    setNewDate(addDaysInputValue(originalDate, 7))
    setNewStart(timeInputValue(selectedLesson.scheduledDate))
    setNewEnd(timeInputValue(selectedLesson.scheduledEndDate ?? selectedLesson.scheduledDate))
  }, [selectedLesson?.id])

  const confirmTimePicker = (hour: number, minute: number) => {
    const value = `${pad(hour)}:${pad(minute)}`
    if (timePickerTarget === 'end') setNewEnd(value)
    else setNewStart(value)
    setTimePickerTarget(undefined)
  }

  const selectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId)
    setSelectingLesson(false)
  }

  const submit = async () => {
    if (!classId || !selectedLesson) {
      Taro.showToast({ title: '请选择原课次', icon: 'none' })
      return
    }
    if (changeType !== 'postpone' && newEnd <= newStart) {
      Taro.showToast({ title: '结束时间必须晚于开始时间', icon: 'none' })
      return
    }

    setSaving(true)
    try {
      if (changeType === 'leave') {
        const scheduledDate = isoFromDateAndTime(newDate, newStart)
        const scheduledEndDate = isoFromDateAndTime(newDate, newEnd)
        await lessonChangeService.requestLessonLeave(selectedLesson.id, {
          scheduledDate,
          scheduledEndDate,
          reason: `${reason}${description.trim() ? ` · ${description.trim()}` : ''}`
        })
      } else if (changeType === 'reschedule') {
        const scheduledDate = isoFromDateAndTime(newDate, newStart)
        const scheduledEndDate = isoFromDateAndTime(newDate, newEnd)
        await lessonChangeService.rescheduleLesson(selectedLesson.id, {
          scheduledDate,
          scheduledEndDate,
          reason,
          description: description.trim() || null
        })
      } else {
        await lessonChangeService.postponeLesson(selectedLesson.id, {
          reason,
          description: description.trim() || null
        })
      }
      await loadData()
      Taro.showToast({ title: '课次已变更', icon: 'none' })
      Taro.navigateBack()
    } catch (err) {
      setError(err instanceof Error ? err.message : '课次变更失败')
      Taro.showToast({ title: err instanceof Error ? err.message : '课次变更失败', icon: 'none' })
    } finally {
      setSaving(false)
    }
  }

  if (selectingLesson) {
    return (
      <View className='lesson-select-page' style={{ paddingTop: `${customNavTop}px` }}>
        <View className='lesson-select-header'>
          <View className='select-header-left'>
            <View className='change-back-button' onClick={() => setSelectingLesson(false)}>
              <Icon name='arrow-left' size={26} />
            </View>
            <View className='select-header-icon'>
              <Icon name='calendar-days' size={22} />
            </View>
            <Text className='lesson-select-title'>课次变更</Text>
          </View>
        </View>
        <View className='lesson-list-panel'>
          <ScrollView scrollY className='lesson-list-scroll'>
            {selectableLessons.length === 0 && <Text className='select-empty'>暂无可选择课次</Text>}
            {selectableLessons.map((lesson) => (
              <View
                key={lesson.id}
                className={`lesson-select-row ${lesson.id === selectedLesson?.id ? 'lesson-select-row-active' : ''}`}
                onClick={() => selectLesson(lesson.id)}
              >
                <View>
                  <Text className='lesson-select-row-title'>{displayLesson(lesson)}</Text>
                  <Text className='lesson-select-row-status'>{statusText(lesson)}</Text>
                </View>
                {lesson.id === selectedLesson?.id && <View className='select-check' />}
              </View>
            ))}
          </ScrollView>
        </View>
        <View className='lesson-select-footer'>
          <Button className='select-cancel-button' onClick={() => setSelectingLesson(false)}>取消</Button>
          <Button className='select-confirm-button' onClick={() => setSelectingLesson(false)}>确认变更</Button>
        </View>
      </View>
    )
  }

  return (
    <View className='lesson-change-page' style={{ paddingTop: `${customNavTop}px` }}>
      <View className='change-header'>
        <View className='change-title-row'>
          <View className='change-back-button' onClick={() => Taro.navigateBack()}>
            <Icon name='arrow-left' size={26} />
          </View>
          <View className='change-title-icon'>
            <Icon name='calendar-days' size={24} />
          </View>
          <Text className='change-page-title'>课次变更</Text>
        </View>
        <Text className='change-subtitle'>请假、临时调课或顺延后，新课次会参与提醒和打卡。</Text>
      </View>

      <ErrorView text={error} />

      <View className='current-lesson-card'>
        <View className='current-lesson-icon'>
          <Icon name='palette' size={20} />
        </View>
        <View className='current-lesson-copy'>
          <Text className='current-class-name'>{cls?.courseName ?? cls?.className ?? '课程'}</Text>
          <Text className='current-lesson-text'>原课次：{displayLesson(selectedLesson)}</Text>
        </View>
      </View>

      <View className='change-section change-section-lesson'>
        <View className='change-section-header'>
          <View className='change-section-icon'>
            <Icon name='calendar-clock' size={20} />
          </View>
          <Text className='change-label'>选择原课次</Text>
        </View>
        <View className='lesson-select-field' onClick={() => setSelectingLesson(true)}>
          <Text>{displayLesson(selectedLesson)}</Text>
          <Icon name='chevron-down' size={20} className='select-arrow' />
        </View>
      </View>

      <View className='change-section change-section-type'>
        <View className='change-section-header'>
          <View className='change-section-icon'>
            <Icon name='arrow-right-left' size={20} />
          </View>
          <Text className='change-label'>变更类型</Text>
        </View>
        <View className='chip-row'>
          <SoftChip label='孩子请假' active={changeType === 'leave'} onClick={() => setChangeType('leave')} />
          <SoftChip label='临时调课' active={changeType === 'reschedule'} onClick={() => setChangeType('reschedule')} />
          <SoftChip label='课时顺延' active={changeType === 'postpone'} onClick={() => setChangeType('postpone')} />
        </View>
      </View>

      <View className='change-section change-section-reason'>
        <View className='change-section-header'>
          <View className='change-section-icon'>
            <Icon name='message-square' size={20} />
          </View>
          <Text className='change-label'>原因归因</Text>
        </View>
        <View className='chip-row reason-row'>
          {reasons.map((item) => (
            <SoftChip key={item} label={item} active={reason === item} onClick={() => setReason(item)} />
          ))}
        </View>
      </View>

      {changeType !== 'postpone' && (
        <View className='change-section time-section'>
          <View className='change-section-header'>
            <View className='change-section-icon'>
              <Icon name='repeat' size={20} />
            </View>
            <Text className='change-label'>新上课时段</Text>
          </View>
          <View className='date-row lesson-change-date-row' onClick={() => setDatePickerOpen(true)}>
            <View className='sticker-icon sticker-icon-sage'>
              <Icon name='calendar-days' size={22} className='line-icon' />
            </View>
            <View>
              <Text className='date-title'>新上课日期</Text>
              <Text className='date-value'>{displayDate(newDate)}</Text>
            </View>
            <Icon name='chevron-right' size={18} className='chevron-icon' />
          </View>
          <View className='two-column'>
            <View className='time-button' onClick={() => setTimePickerTarget('start')}>
              <Text>开始</Text>
              <Text>{newStart}</Text>
            </View>
            <View className='time-button' onClick={() => setTimePickerTarget('end')}>
              <Text>结束</Text>
              <Text>{newEnd}</Text>
            </View>
          </View>
        </View>
      )}

      <View className='change-section change-section-description'>
        <View className='change-section-header'>
          <View className='change-section-icon'>
            <Icon name='notebook-pen' size={20} />
          </View>
          <Text className='change-label'>原因说明</Text>
        </View>
        <Input
          className='reason-input'
          value={description}
          placeholder='原因说明（可选）'
          onInput={(event) => setDescription(event.detail.value)}
        />
      </View>

      <View className='change-actions'>
        <Button className='change-cancel-button' disabled={saving} onClick={() => Taro.navigateBack()}>取消</Button>
        <Button className='change-submit-button' loading={saving} disabled={saving} onClick={submit}>确认变更</Button>
      </View>
      <DatePickerModal open={datePickerOpen} value={newDate} onChange={setNewDate} onClose={() => setDatePickerOpen(false)} />
      <TimePickerModal
        open={Boolean(timePickerTarget)}
        hour={timePickerValue.hour}
        minute={timePickerValue.minute}
        onConfirm={confirmTimePicker}
        onClose={() => setTimePickerTarget(undefined)}
      />
    </View>
  )
}

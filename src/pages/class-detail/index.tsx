import { useEffect, useMemo, useState } from 'react'
import Taro, { useDidShow, usePullDownRefresh, useRouter } from '@tarojs/taro'
import { Button, Text, View } from '@tarojs/components'
import { ErrorView, Icon, useCustomNavTop } from '@/components'
import type { Lesson, LessonChangeRecord, TrainingClass } from '@/models'
import { classService } from '@/services/class-service'
import { lessonChangeService } from '@/services/lesson-change-service'
import { useClassStore } from '@/store/class-store'
import { useLessonStore } from '@/store/lesson-store'
import { useReminderStore } from '@/store/reminder-store'
import { useDataSyncStore } from '@/store/data-sync-store'
import { formatTimeRange, parseLocalDateTime, toTimestamp } from '@/utils/date'
import { classIconName } from '@/utils/class-icons'
import { money, percent } from '@/utils/format'
import { lessonChangeOriginalDate, lessonChangeOriginalEndDate, lessonChangeTypeText, parseLessonChangeNote } from '@/utils/lesson-change'
import { isLessonActionable, isLessonCheckedIn, lessonChangeStatus, needsLessonBackfill } from '@/utils/lesson-flow'
import './index.scss'

const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

const lessonTimeText = (lesson?: Lesson): string => {
  if (!lesson) return '暂无待上课课次'
  const date = parseLocalDateTime(lesson.scheduledDate)
  return `${formatTimeRange(lesson.scheduledDate, lesson.scheduledEndDate)}\n${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}）`
}

const changeMetaTimeText = (scheduledDate: string, scheduledEndDate?: string | null) => {
  const date = parseLocalDateTime(scheduledDate)
  return `${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}） ${formatTimeRange(scheduledDate, scheduledEndDate)}`
}

const fallbackChangeType = (lesson: Lesson): LessonChangeRecord['type'] => {
  const status = lessonChangeStatus(lesson)
  if (status === 'leave') return 'leave'
  if (status === 'postponed') return 'postpone'
  return 'reschedule'
}

export default function ClassDetailPage() {
  const router = useRouter()
  const customNavTop = useCustomNavTop()
  const classId = router.params.classId
  const lessonId = router.params.lessonId
  const upsertClass = useClassStore((state) => state.upsertClass)
  const classes = useClassStore((state) => state.classes)
  const lessons = useLessonStore((state) => state.lessons)
  const isLessonLoading = useLessonStore((state) => state.isLoading)
  const lessonError = useLessonStore((state) => state.error)
  const loadClassLessons = useLessonStore((state) => state.loadClassLessons)
  const checkinLesson = useLessonStore((state) => state.checkinLesson)
  const updateLesson = useLessonStore((state) => state.updateLesson)
  const deleteLesson = useLessonStore((state) => state.deleteLesson)
  const initReminder = useReminderStore((state) => state.init)
  const syncReminder = useReminderStore((state) => state.syncFromServer)
  const reminderSettings = useReminderStore((state) => state.settings)
  const subscribeLessonReminders = useReminderStore((state) => state.subscribeLessonReminders)
  const isSubscribingReminder = useReminderStore((state) => state.isSubscribing)
  const reminderError = useReminderStore((state) => state.error)
  const subscribedLessonIds = useReminderStore((state) => state.subscribedLessonIds)
  const refreshVersion = useDataSyncStore((state) => state.refreshVersion)
  const [cls, setCls] = useState<TrainingClass | undefined>(classes.find((item) => item.id === classId))
  const [changeRecords, setChangeRecords] = useState<LessonChangeRecord[]>([])
  const [error, setError] = useState<string>()
  const classLessons = useMemo(() => lessons.filter((lesson) => lesson.classId === classId), [lessons, classId])
  const sortedLessons = useMemo(
    () => [...classLessons].sort((a, b) => toTimestamp(a.scheduledDate) - toTimestamp(b.scheduledDate)),
    [classLessons]
  )
  const scheduledLessons = useMemo(
    () => sortedLessons.filter((lesson) => isLessonActionable(lesson)),
    [sortedLessons]
  )
  const classReminderLessons = useMemo(() => {
    const subscribedIds = new Set(subscribedLessonIds)
    return scheduledLessons.filter((lesson) => {
      if (subscribedIds.has(lesson.id)) return false
      return toTimestamp(lesson.scheduledDate) > Date.now()
    })
  }, [scheduledLessons, subscribedLessonIds])
  const nextLesson = useMemo(
    () => scheduledLessons.find((lesson) => toTimestamp(lesson.scheduledEndDate ?? lesson.scheduledDate) >= Date.now()),
    [scheduledLessons]
  )
  const latestOverdueLesson = useMemo(
    () => [...scheduledLessons].reverse().find((lesson) => needsLessonBackfill(lesson)),
    [scheduledLessons]
  )
  const fallbackChangeRecords = useMemo(
    () => sortedLessons
      .filter((lesson) => lessonChangeStatus(lesson) !== 'normal')
      .map((lesson): LessonChangeRecord => {
        const meta = parseLessonChangeNote(lesson.notes)
        return {
          id: `legacy-${lesson.id}`,
          lessonId: lesson.id,
          classId: lesson.classId,
          childId: cls?.childId ?? '',
          type: meta?.type ?? fallbackChangeType(lesson),
          reason: meta?.reason ?? lesson.leaveReason ?? undefined,
          description: meta?.description,
          originalScheduledDate: meta?.originalScheduledDate ?? lesson.scheduledDate,
          originalScheduledEndDate: meta?.originalScheduledEndDate ?? lesson.scheduledEndDate,
          newScheduledDate: meta?.newScheduledDate,
          newScheduledEndDate: meta?.newScheduledEndDate,
          makeupLessonId: meta?.makeupLessonId,
          status: 'active',
          createdAt: lesson.scheduledDate
        }
      }),
    [sortedLessons, cls?.childId]
  )

  const refresh = async () => {
    if (!classId) return
    try {
      const latest = await classService.getClass(classId)
      setCls(latest)
      upsertClass(latest)
      const [_, records] = await Promise.all([
        loadClassLessons(classId),
        lessonChangeService.getClassLessonChanges(classId)
      ])
      setChangeRecords(records)
      setError(undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载班级失败')
    }
  }

  useEffect(() => {
    refresh()
    initReminder()
    syncReminder()
  }, [classId, initReminder, syncReminder])

  useDidShow(() => {
    refresh()
  })

  useEffect(() => {
    if (!classId) return
    refresh()
  }, [classId, refreshVersion])

  usePullDownRefresh(() => {
    refresh().finally(() => {
      Taro.stopPullDownRefresh()
    })
  })

  const actionToast = async (promise: Promise<boolean>, title: string) => {
    try {
      await promise
      await refresh()
      Taro.showToast({ title, icon: 'none' })
    } catch (err) {
      Taro.showToast({ title: err instanceof Error ? err.message : '打卡失败', icon: 'none' })
    }
  }

  const subscribeClassLessons = async () => {
    const ok = await subscribeLessonReminders(classReminderLessons)
    if (ok) {
      Taro.showToast({ title: '已登记 1 节课', icon: 'none' })
    }
  }

  const undoLessonChange = async (lesson: Lesson, record?: LessonChangeRecord) => {
    const meta = parseLessonChangeNote(lesson.notes)
    const confirmed = await Taro.showModal({
      title: '撤销课次变更',
      content: '撤销后，课次时间会恢复为原时间。',
      confirmText: '撤销',
      cancelText: '取消'
    })
    if (!confirmed.confirm) return

    try {
      if (record?.id) {
        await lessonChangeService.revokeLessonChange(record.id)
        await refresh()
        Taro.showToast({ title: '已撤销', icon: 'none' })
        return
      }
      if (meta?.makeupLessonId) await deleteLesson(meta.makeupLessonId)
      const updated = await updateLesson(lesson.id, {
        scheduledDate: meta?.originalScheduledDate ?? lesson.scheduledDate,
        scheduledEndDate: meta?.originalScheduledEndDate ?? lesson.scheduledEndDate ?? undefined,
        status: 'scheduled',
        notes: ''
      })
      if (!updated) {
        Taro.showToast({ title: '撤销失败', icon: 'none' })
        return
      }
    } catch (err) {
      Taro.showToast({ title: err instanceof Error ? err.message : '撤销失败', icon: 'none' })
      return
    }
    await refresh()
    Taro.showToast({ title: '已撤销', icon: 'none' })
  }

  if (!cls) {
    return <View className='class-detail-page' style={{ paddingTop: `${customNavTop}px` }}><ErrorView text={error ?? '未找到班级'} /></View>
  }

  const usedPercent = percent(cls.usedHours, cls.totalHours)
  const perLessonValue = cls.totalHours > 0 ? cls.totalFee / cls.totalHours : 0
  const requestedLesson = lessonId ? sortedLessons.find((lesson) => lesson.id === lessonId) : undefined
  const shouldWaitForRequestedLesson = Boolean(lessonId) && !requestedLesson && (isLessonLoading || classLessons.length === 0)
  const primaryLesson = shouldWaitForRequestedLesson
    ? undefined
    : requestedLesson ?? latestOverdueLesson ?? nextLesson ?? scheduledLessons[0]
  const isPrimaryLessonCheckedIn = primaryLesson ? isLessonCheckedIn(primaryLesson) : false
  const isPrimaryLessonOverdue = primaryLesson
    ? needsLessonBackfill(primaryLesson)
    : false
  const activeChangeRecords = changeRecords.length > 0 ? changeRecords.filter((item) => item.status === 'active') : fallbackChangeRecords
  const handleCheckin = () => {
    if (!primaryLesson) {
      Taro.showToast({ title: '暂无可打卡课次', icon: 'none' })
      return
    }
    if (isPrimaryLessonCheckedIn) return
    if (toTimestamp(primaryLesson.scheduledDate) > Date.now()) {
      Taro.showToast({ title: '课程未开始', icon: 'none' })
      return
    }
    if (isPrimaryLessonOverdue) {
      actionToast(
        checkinLesson(primaryLesson.id, {
          actualStartTime: primaryLesson.scheduledDate,
          actualEndTime: primaryLesson.scheduledEndDate ?? primaryLesson.scheduledDate,
          notes: '补打卡',
          backdated: true
        }),
        '已补打卡'
      )
      return
    }
    actionToast(checkinLesson(primaryLesson.id), '已打卡')
  }

  return (
    <View className='class-detail-page' style={{ paddingTop: `${customNavTop}px` }}>
      <View className='detail-nav'>
        <View className='back-button' onClick={() => Taro.navigateBack()}>
          <Icon name='arrow-left' size={20} className='detail-icon detail-icon-back' />
        </View>
        <Text className='detail-title'>{cls.courseName}</Text>
        <View className='more-button'>
          <Icon name='calendar-days' size={20} className='detail-icon detail-icon-more' />
        </View>
      </View>

      <ErrorView text={error} />
      <ErrorView text={lessonError} />
      <ErrorView text={reminderError} />

      <View className='progress-card'>
        <View className='progress-head'>
          <View className='progress-icon'>
            <Icon name={classIconName(cls.icon)} size={22} className='detail-icon detail-icon-palette' />
          </View>
          <View className='progress-copy'>
            <Text className='progress-label'>课时进度</Text>
            <View className='progress-value-line'>
              <Text className='progress-value'>{cls.usedHours}</Text>
              <Text className='progress-slash'>/</Text>
              <Text className='progress-total'>{cls.totalHours}</Text>
              <Text className='progress-unit'>课时</Text>
            </View>
          </View>
        </View>
        <View className='progress-track'>
          <View className='progress-fill' style={{ width: `${usedPercent}%` }} />
        </View>
        <Text className='remaining-text'>剩余 {cls.remainingHours} 课时</Text>
      </View>

      <View className='info-card next-card'>
        <View className='info-row'>
          <View className='info-icon'>
            <Icon name='calendar-check' size={22} className='detail-icon detail-icon-calendar' />
          </View>
          <View className='info-copy'>
            <Text className='info-title'>{isPrimaryLessonCheckedIn ? '已打卡课次' : isPrimaryLessonOverdue ? '待补打卡课次' : '下次上课时间'}</Text>
            <Text className='info-value'>{lessonTimeText(primaryLesson)}</Text>
          </View>
        </View>
      </View>

      <View className='info-card class-reminder-card'>
        <View className='info-row class-reminder-row'>
          <View className='info-icon class-reminder-icon'>
            <Icon name='bell-ring' size={22} className='detail-icon detail-icon-calendar' />
          </View>
          <View className='info-copy'>
            <Text className='info-title'>本班提醒</Text>
            <Text className='info-value'>
              {reminderSettings.enabled
                ? classReminderLessons.length > 0
                  ? `还有 ${classReminderLessons.length} 节课未登记提醒`
                  : '本班可提醒课次已登记'
                : '请先在提醒设置中启用提醒'}
            </Text>
            {classReminderLessons.length > 1 && (
              <Text className='class-reminder-progress'>每次点击订阅下一节课</Text>
            )}
          </View>
          <Button
            className='lesson-reminder-button class-reminder-button'
            loading={isSubscribingReminder}
            disabled={!reminderSettings.enabled || classReminderLessons.length === 0}
            onClick={subscribeClassLessons}
          >
            {classReminderLessons.length > 1 ? '订阅下一节' : '订阅提醒'}
          </Button>
        </View>
      </View>

      <Text className='section-heading'>费用信息摘要</Text>
      <View className='fee-card'>
        <View className='fee-item'>
          <Text className='fee-label'>剩余课时价值</Text>
          <Text className='fee-value'>{money(perLessonValue * cls.remainingHours)}</Text>
        </View>
        <View className='fee-divider' />
        <View className='fee-item'>
          <Text className='fee-label'>已缴总费</Text>
          <Text className='fee-value'>{money(cls.totalFee)} ({cls.totalHours}课时)</Text>
        </View>
      </View>

      <Text className='section-heading'>课次变更记录</Text>
      <View className='change-card'>
        {activeChangeRecords.length === 0 && <Text className='muted-text'>暂无课次变更记录</Text>}
        {activeChangeRecords.map((record) => {
          const linkedLesson = sortedLessons.find((item) => item.id === record.lessonId)
          const typeText = lessonChangeTypeText(linkedLesson?.status ?? 'rescheduled', record.type === 'cancel' || record.type === 'revoke' ? 'reschedule' : record.type)
          const reasonText = record.reason ?? '课次变更'
          const originalText = changeMetaTimeText(lessonChangeOriginalDate(record), lessonChangeOriginalEndDate(record))
          const newText = record.newScheduledDate ? changeMetaTimeText(record.newScheduledDate, record.newScheduledEndDate) : undefined

          return (
            <View className='change-row' key={record.id}>
              <View className='change-row-icon'>
                <Icon name='calendar-x' size={18} className='detail-icon detail-icon-calendar-x' />
              </View>
              <View className='change-row-copy'>
                <Text className='change-title'>{typeText} · {reasonText} · 生效中</Text>
                <Text className='change-note'>原：{originalText}</Text>
                {newText && <Text className='change-note'>新：{newText}</Text>}
              </View>
              {linkedLesson && !isLessonCheckedIn(linkedLesson) && (
                <Button className='undo-change-button' onClick={() => undoLessonChange(linkedLesson, record)}>撤销</Button>
              )}
            </View>
          )
        })}
      </View>

      <View className='bottom-actions'>
        <Button className='secondary-bottom-button' disabled={isPrimaryLessonCheckedIn} onClick={() => Taro.navigateTo({ url: `/pages/lesson-change/index?classId=${cls.id}${primaryLesson ? `&lessonId=${primaryLesson.id}` : ''}` })}>
          <Icon name='calendar-days' size={18} className='detail-icon detail-icon-calendar-small' />
          <Text>课次变更</Text>
        </Button>
        <Button className='primary-bottom-button' disabled={isPrimaryLessonCheckedIn} onClick={handleCheckin}>
          <Icon name='badge-check' size={18} className='detail-icon detail-icon-check' />
          <Text>{isPrimaryLessonCheckedIn ? '已打卡' : isPrimaryLessonOverdue ? '去补打卡' : '上课打卡'}</Text>
        </Button>
      </View>
    </View>
  )
}

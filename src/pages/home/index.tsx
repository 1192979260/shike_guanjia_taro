import { useEffect, useMemo, useState } from 'react'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { Button, Text, View } from '@tarojs/components'
import { ChildAvatar, EmptyState, ErrorView, Icon, OrganicProgressBar, PageShell, SectionTitle, SoftChip, StickerCard, useCustomNavTop } from '@/components'
import type { Lesson, TrainingClass } from '@/models'
import { useAuthStore } from '@/store/auth-store'
import { useChildStore } from '@/store/child-store'
import { useClassStore } from '@/store/class-store'
import { useCostStore } from '@/store/cost-store'
import { useLessonStore } from '@/store/lesson-store'
import { useReminderStore } from '@/store/reminder-store'
import { useDataSyncStore } from '@/store/data-sync-store'
import { useThemeStore } from '@/store/theme-store'
import { classStatusText, money } from '@/utils/format'
import { formatDate, formatTimeRange, toTimestamp } from '@/utils/date'
import { isLessonActionable, isLessonToday, lessonDisplayStatus } from '@/utils/lesson-flow'
import './index.scss'

const tabs = ['首页', '课表', '班级', '统计', '我的']
const tabIcons = ['house', 'calendar-days', 'book-open', 'chart-column', 'user-round']
const tabSubtitles = ['今日课程总览', '未来 3 天课程安排', '班级与课时进度', '培训开支统计', '家庭与账号设置']

export default function HomePage() {
  const [tab, setTab] = useState(0)
  const customNavTop = useCustomNavTop()
  const restoreSession = useAuthStore((state) => state.restoreSession)
  const isInitialized = useAuthStore((state) => state.isInitialized)
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn)
  const loadChildren = useChildStore((state) => state.loadChildren)
  const loadClasses = useClassStore((state) => state.loadClasses)
  const loadExpenseView = useCostStore((state) => state.loadExpenseView)
  const loadLessons = useLessonStore((state) => state.loadLessons)
  const loadHomeLessons = useLessonStore((state) => state.loadHomeLessons)
  const loadUpcomingLessons = useLessonStore((state) => state.loadUpcomingLessons)
  const initReminder = useReminderStore((state) => state.init)
  const syncReminder = useReminderStore((state) => state.syncFromServer)
  const syncTheme = useThemeStore((state) => state.syncFromServer)
  const selectedChildId = useClassStore((state) => state.selectedChildId)
  const refreshVersion = useDataSyncStore((state) => state.refreshVersion)

  useEffect(() => {
    restoreSession()
  }, [restoreSession])

  const refreshActiveTabData = async (activeTab = tab) => {
    if (activeTab === 0) {
      // Home owns today's lessons and backfill lessons via /api/lessons/home.
      // Calling loadLessons() here introduces a race that can overwrite
      // needsBackfillLessons with a narrower date-range result.
      await Promise.all([loadChildren(), loadClasses(), loadHomeLessons(), initReminder(), syncReminder(), syncTheme()])
      return
    }
    if (activeTab === 1) {
      await Promise.all([loadChildren(), loadClasses(), loadHomeLessons(), loadUpcomingLessons(2, selectedChildId), syncTheme()])
      return
    }
    if (activeTab === 2) {
      await Promise.all([loadChildren(), loadClasses(), syncTheme()])
      return
    }
    if (activeTab === 3) {
      const now = new Date()
      await Promise.all([loadChildren(), loadClasses(), loadLessons(), loadExpenseView(now.getFullYear(), now.getMonth() + 1, selectedChildId), syncTheme()])
      return
    }
    await Promise.all([loadChildren(), loadClasses(), syncTheme()])
  }

  useEffect(() => {
    if (!isInitialized) return
    if (!isLoggedIn) {
      Taro.reLaunch({ url: '/pages/login/index' })
      return
    }
    refreshActiveTabData()
  }, [isInitialized, isLoggedIn, tab, refreshVersion, selectedChildId, loadHomeLessons, loadLessons, loadUpcomingLessons, loadChildren, loadClasses, loadExpenseView, initReminder, syncReminder])

  useDidShow(() => {
    if (!isInitialized || !isLoggedIn) return
    refreshActiveTabData()
  })

  usePullDownRefresh(() => {
    if (!isInitialized || !isLoggedIn) {
      Taro.stopPullDownRefresh()
      return
    }
    refreshActiveTabData().finally(() => {
      Taro.stopPullDownRefresh()
    })
  })

  const headerAction = tab === 3
    ? (
        <View className='stats-round-icon'>
          <Icon name='piggy-bank' size={22} className='line-icon' />
        </View>
      )
    : tab === 4
      ? undefined
      : (
          <View className='round-calendar' onClick={() => Taro.navigateTo({ url: '/pages/class-form/index?mode=create' })}>
            <Icon name='calendar-days' size={20} className='line-icon' />
          </View>
        )

  return (
    <PageShell
      title='课时管家'
      subtitle={tabSubtitles[tab]}
      actions={headerAction}
      subtitleProminent
      style={{ paddingTop: `${customNavTop + 28}px` }}
    >
      <View className='tab-panels'>
        <View className={`tab-panel ${tab === 0 ? 'tab-panel-active' : ''}`}>
          <DashboardTab />
        </View>
        <View className={`tab-panel ${tab === 1 ? 'tab-panel-active' : ''}`}>
          <ScheduleTab />
        </View>
        <View className={`tab-panel ${tab === 2 ? 'tab-panel-active' : ''}`}>
          <ClassesTab />
        </View>
        <View className={`tab-panel ${tab === 3 ? 'tab-panel-active' : ''}`}>
          <StatsTab />
        </View>
        <View className={`tab-panel ${tab === 4 ? 'tab-panel-active' : ''}`}>
          <MeTab />
        </View>
      </View>
      <View className='bottom-tabs'>
        {tabs.map((item, index) => (
          <View key={item} className={`bottom-tab ${tab === index ? 'bottom-tab-active' : ''}`} onClick={() => setTab(index)}>
            <Icon name={tabIcons[index]} size={20} className='tab-icon' />
            <Text>{item}</Text>
          </View>
        ))}
      </View>
    </PageShell>
  )
}

function DashboardTab() {
  const todayLessons = useLessonStore((state) => state.todayLessons)
  const needsBackfillLessons = useLessonStore((state) => state.needsBackfillLessons)
  const classes = useClassStore((state) => state.classes)
  const children = useChildStore((state) => state.children)
  const selectedChildId = useClassStore((state) => state.selectedChildId)
  const setChildFilter = useClassStore((state) => state.setChildFilter)
  const active = classes.filter((item) => item.status === 'active')
  const visibleTodayLessons = todayLessons.filter((lesson) => {
    if (!selectedChildId) return true
    const cls = classes.find((item) => item.id === lesson.classId)
    return cls?.childId === selectedChildId
  })
  const visibleNeedsBackfillLessons = needsBackfillLessons.filter((lesson) => {
    if (!selectedChildId) return true
    const cls = classes.find((item) => item.id === lesson.classId)
    return cls?.childId === selectedChildId
  })
  const now = Date.now()
  const scheduledTodayLessons = visibleTodayLessons.filter((item) => isLessonActionable(item))
  const nextLesson = scheduledTodayLessons.find((item) => lessonEndTime(item) >= now)
  const overdueLessons = visibleNeedsBackfillLessons
  const nextLessonClass = nextLesson ? classes.find((item) => item.id === nextLesson.classId) : undefined
  const primaryTodayLesson = nextLesson ?? scheduledTodayLessons[0]
  const openTodayLesson = () => {
    const targetLesson = primaryTodayLesson
    if (!targetLesson) {
      Taro.showToast({ title: '今日暂无可打卡课程', icon: 'none' })
      return
    }
    Taro.navigateTo({ url: `/pages/class-detail/index?classId=${targetLesson.classId}&lessonId=${targetLesson.id}` })
  }
  const nextLessonTitle = nextLessonClass?.courseName
    ?? nextLessonClass?.className
    ?? (visibleTodayLessons.length > 0 ? '今日课程已结束' : '今日无课')
  const nextLessonMeta = nextLesson && nextLessonClass
    ? `${formatTimeRange(nextLesson.scheduledDate, nextLesson.scheduledEndDate)} · ${nextLessonClass.courseName} · 剩余 ${nextLessonClass.remainingHours} 课时`
    : visibleTodayLessons.length > 0
      ? `今日课程 ${visibleTodayLessons.length} 节${overdueLessons.length > 0 ? `，待补打卡 ${overdueLessons.length} 节` : ''}`
      : `进行中班级 ${active.length} 个，今日暂无课程`

  return (
    <View className='home-page'>
      <View className='chip-row home-filter-row'>
        <SoftChip label='全部宝贝' active={!selectedChildId} onClick={() => setChildFilter(undefined)} />
        {children.map((child) => <SoftChip key={child.id} label={child.name} active={selectedChildId === child.id} onClick={() => setChildFilter(child.id)} />)}
        <SoftChip label='添加' onClick={() => Taro.navigateTo({ url: '/pages/add-child/index' })} />
      </View>
      <StickerCard className='today-card' onClick={openTodayLesson}>
        <View>
          <Text className='today-label'>今日旅程</Text>
          <Text className='today-title'>{nextLessonTitle}</Text>
          <Text className='today-meta'>{nextLessonMeta}</Text>
        </View>
        <View className='today-star'>
          <Icon name='star' size={24} className='star-icon' />
        </View>
      </StickerCard>
      {classes.length > 0 && overdueLessons.length > 0 && (
        <>
          <SectionTitle title='待补打卡' note={`${overdueLessons.length} 节待处理`} />
          {overdueLessons.map((lesson) => <HomeLessonRow key={lesson.id} lesson={lesson} />)}
        </>
      )}
      <SectionTitle title='首页只展示今日课程' note='未来 3 天请前往课表查看' />
    </View>
  )
}

function ScheduleTab() {
  const children = useChildStore((state) => state.children)
  const selectedChildId = useClassStore((state) => state.selectedChildId)
  const setChildFilter = useClassStore((state) => state.setChildFilter)
  const todayLessons = useLessonStore((state) => state.todayLessons)
  const upcomingLessons = useLessonStore((state) => state.upcomingLessons)
  const classes = useClassStore((state) => state.classes)
  const selectedChild = children.find((child) => child.id === selectedChildId)
  const visibleLessons = useMemo(() => {
    const mergedLessons = [...todayLessons, ...upcomingLessons]
    const dedupedLessons = mergedLessons.filter((lesson, index, items) =>
      items.findIndex((item) => item.id === lesson.id) === index
    )

    return dedupedLessons.filter((lesson) => {
      if (!selectedChildId) return true
      const cls = classes.find((item) => item.id === lesson.classId)
      return cls?.childId === selectedChildId
    })
  }, [classes, selectedChildId, todayLessons, upcomingLessons])

  return (
    <View className='schedule-page'>
      <View className='chip-row'>
        <SoftChip label='全部宝贝' active={!selectedChildId} onClick={() => setChildFilter(undefined)} />
        {children.map((child) => <SoftChip key={child.id} label={child.name} active={selectedChildId === child.id} onClick={() => setChildFilter(child.id)} />)}
      </View>
      <SectionTitle title={selectedChild ? `${selectedChild.name}未来 3 天课程` : '未来 3 天课程'} note={`含今天 · ${visibleLessons.length} 节课`} />
      {visibleLessons.length === 0 && <EmptyState text={selectedChild ? `${selectedChild.name}未来 3 天暂无课程` : '未来 3 天暂无课程'} />}
      {visibleLessons.map((lesson) => <LessonRow key={lesson.id} lesson={lesson} />)}
    </View>
  )
}

function ClassesTab() {
  const children = useChildStore((state) => state.children)
  const selectedChildId = useClassStore((state) => state.selectedChildId)
  const selectedCourse = useClassStore((state) => state.selectedCourse)
  const setChildFilter = useClassStore((state) => state.setChildFilter)
  const setCourseFilter = useClassStore((state) => state.setCourseFilter)
  const clearCourseFilter = useClassStore((state) => state.clearCourseFilter)
  const uniqueCourses = useClassStore((state) => state.uniqueCourses)
  const filteredClasses = useClassStore((state) => state.filteredClasses)
  const activeCount = useClassStore((state) => state.activeClasses)().length
  const classes = filteredClasses()
  const activeClasses = classes.filter((cls) => cls.status === 'active' || cls.status === 'paused')
  const endedClasses = classes.filter((cls) => cls.status === 'ended')
  const hasAnyClass = useClassStore((state) => state.classes).length > 0
  const [menuClass, setMenuClass] = useState<TrainingClass>()

  const childName = (cls: TrainingClass) => children.find((child) => child.id === cls.childId)?.name

  return (
    <View className='classes-page'>
      {hasAnyClass && <Text className='classes-count'>共 {activeCount} 个进行中班级</Text>}
      <View className='chip-row filter-row'>
        <SoftChip label='全部宝贝' active={!selectedChildId} onClick={() => setChildFilter(undefined)} />
        {children.map((child) => <SoftChip key={child.id} label={child.name} active={selectedChildId === child.id} onClick={() => setChildFilter(child.id)} />)}
      </View>
      <View className='chip-row filter-row'>
        <SoftChip label='全部科目' active={!selectedCourse} onClick={clearCourseFilter} />
        {uniqueCourses().map((course) => <SoftChip key={course} label={course} active={selectedCourse === course} onClick={() => setCourseFilter(course)} />)}
      </View>
      {!hasAnyClass && <ClassEmptyState />}
      {hasAnyClass && classes.length === 0 && <EmptyState text='当前筛选条件下暂无班级' />}
      {activeClasses.map((cls) => (
        <ClassListCard
          key={cls.id}
          cls={cls}
          childName={childName(cls)}
          onOpen={() => Taro.navigateTo({ url: `/pages/class-detail/index?classId=${cls.id}` })}
          onMore={() => setMenuClass(cls)}
        />
      ))}
      {endedClasses.length > 0 && <SectionTitle title='已结束' />}
      {endedClasses.map((cls) => (
        <ClassListCard
          key={cls.id}
          cls={cls}
          childName={childName(cls)}
          onOpen={() => Taro.navigateTo({ url: `/pages/class-detail/index?classId=${cls.id}` })}
          onMore={() => setMenuClass(cls)}
        />
      ))}
      {menuClass && <ClassManageSheet cls={menuClass} onClose={() => setMenuClass(undefined)} />}
    </View>
  )
}

function ClassEmptyState() {
  return (
    <StickerCard className='class-empty-card'>
      <View className='sticker-icon sticker-icon-sage'>
        <Icon name='book-open' size={24} className='line-icon' />
      </View>
      <Text className='empty-title'>还没有班级</Text>
      <Text className='empty-copy'>新建第一个培训班后，可以开始追踪课时和费用。</Text>
      <Button className='class-primary-button' onClick={() => Taro.navigateTo({ url: '/pages/class-form/index?mode=create' })}>
        <Icon name='plus' size={18} className='button-plus' />
        <Text>新建班级</Text>
      </Button>
    </StickerCard>
  )
}

function ClassListCard({ cls, childName, onOpen, onMore }: { cls: TrainingClass; childName?: string; onOpen: () => void; onMore: () => void }) {
  const usedPercent = cls.totalHours > 0 ? (cls.usedHours / cls.totalHours) * 100 : 0
  const perLesson = cls.totalHours > 0 ? cls.totalFee / cls.totalHours : 0
  return (
    <StickerCard className='class-list-card'>
      <View className='class-card-top' onClick={onOpen}>
        <View className='sticker-icon sticker-icon-primary'>
          <Icon name='book-open' size={24} className='line-icon' />
        </View>
        <View className='class-card-main'>
          <Text className='class-card-title'>{cls.courseName}</Text>
          <Text className='class-card-subtitle'>{cls.institutionName}</Text>
          {childName && <Text className='class-card-child'>{childName}</Text>}
        </View>
        <Text className={`remaining-pill remaining-pill-${cls.status}`}>剩余 {cls.remainingHours}</Text>
      </View>
      <OrganicProgressBar value={usedPercent} />
      <View className='class-card-metrics'>
        <Text>课程进度&nbsp; {cls.usedHours} / {cls.totalHours} 节课</Text>
        <Text>总费用 {money(cls.totalFee)}</Text>
      </View>
      <Text className='class-card-price'>客单价 {money(perLesson)}/课</Text>
      <View className='class-card-actions'>
        <Button className='checkin-button' onClick={onOpen}>
          <Icon name='badge-check' size={18} className='mini-check-icon' />
          <Text>打卡</Text>
        </Button>
        <View className='more-button' onClick={onMore}>
          <Icon name='ellipsis' size={20} />
        </View>
      </View>
    </StickerCard>
  )
}

function ClassManageSheet({ cls, onClose }: { cls: TrainingClass; onClose: () => void }) {
  const pauseClass = useClassStore((state) => state.pauseClass)
  const resumeClass = useClassStore((state) => state.resumeClass)
  const deleteClass = useClassStore((state) => state.deleteClass)
  const toggle = async () => {
    if (cls.status === 'paused') await resumeClass(cls.id)
    else await pauseClass(cls.id)
    Taro.showToast({ title: cls.status === 'paused' ? '已恢复课程' : '已暂停课程', icon: 'none' })
    onClose()
  }
  const remove = async () => {
    const result = await Taro.showModal({ title: '确认删除该班级？', content: `您正在尝试删除 ${cls.className}。删除后相关课程记录、考勤及剩余课时数据不可恢复。` })
    if (result.confirm) {
      await deleteClass(cls.id)
      Taro.showToast({ title: '已成功移除班级', icon: 'none' })
      onClose()
    }
  }
  return (
    <View className='sheet-mask' onClick={onClose}>
      <View className='class-manage-sheet' onClick={(event) => event.stopPropagation()}>
        <View className='sheet-header'>
          <View>
            <Text className='sheet-title'>{cls.className}</Text>
            <Text className='sheet-subtitle'>管理班级设置</Text>
          </View>
          <View className='sheet-close' onClick={onClose}>
            <Icon name='x' size={20} />
          </View>
        </View>
        <SheetOption icon='edit' title='编辑班级' onClick={() => {
          onClose()
          Taro.navigateTo({ url: `/pages/class-form/index?mode=edit&classId=${cls.id}` })
        }} />
        <SheetOption icon='renew' title='续费/续班' onClick={() => {
          onClose()
          Taro.navigateTo({ url: `/pages/class-form/index?mode=renew&classId=${cls.id}` })
        }} />
        <SheetOption icon={cls.status === 'paused' ? 'play' : 'pause'} title={cls.status === 'paused' ? '恢复课程' : '暂停课程'} onClick={toggle} />
        <SheetOption icon='delete' title='删除班级' onClick={remove} />
        <Text className='sheet-note'>续班或修改课时数可自动同步至课程计划</Text>
      </View>
    </View>
  )
}

function SheetOption({ icon, title, onClick }: { icon: string; title: string; onClick: () => void }) {
  return (
    <View className='sheet-option' onClick={onClick}>
      <View className='sheet-option-icon'>
        <Icon
          name={icon === 'edit' ? 'pencil' : icon === 'renew' ? 'refresh-cw' : icon === 'pause' ? 'pause' : icon === 'play' ? 'play' : 'trash-2'}
          size={20}
          className='line-icon'
        />
      </View>
      <Text>{title}</Text>
      <Icon name='chevron-right' size={18} className='chevron-icon' />
    </View>
  )
}

function StatsTab() {
  const loadExpenseView = useCostStore((state) => state.loadExpenseView)
  const statistics = useCostStore((state) => state.statistics)
  const breakdown = useCostStore((state) => state.breakdown)
  const remainingValue = useCostStore((state) => state.remainingValue)
  const error = useCostStore((state) => state.error)
  const children = useChildStore((state) => state.children)
  const classes = useClassStore((state) => state.classes)
  const selectedChildId = useClassStore((state) => state.selectedChildId)
  const setChildFilter = useClassStore((state) => state.setChildFilter)
  const now = useMemo(() => new Date(), [])
  const selectedChild = children.find((child) => child.id === selectedChildId)
  const visibleClasses = classes.filter((cls) => !selectedChildId || cls.childId === selectedChildId)
  const breakdownByClassId = useMemo(() => new Map(breakdown.map((item) => [item.classId, item])), [breakdown])
  const totalPaid = visibleClasses.reduce((sum, cls) => sum + cls.totalFee, 0)
  const totalHours = visibleClasses.reduce((sum, cls) => sum + cls.totalHours, 0)
  const usedHours = visibleClasses.reduce((sum, cls) => sum + cls.usedHours, 0)
  const scopedRemainingValue = selectedChildId
    ? visibleClasses.reduce((sum, cls) => sum + (cls.totalHours > 0 ? cls.totalFee / cls.totalHours : 0) * cls.remainingHours, 0)
    : remainingValue
  const consumedValue = Math.max(0, totalPaid - scopedRemainingValue)
  const consumedPercent = totalPaid > 0 ? (consumedValue / totalPaid) * 100 : 0
  const remainingPercent = totalPaid > 0 ? (scopedRemainingValue / totalPaid) * 100 : 0

  useEffect(() => {
    loadExpenseView(now.getFullYear(), now.getMonth() + 1, selectedChildId)
  }, [loadExpenseView, now, selectedChildId])

  return (
    <View className='stats-page'>
      <ErrorView text={error} />
      <View className='chip-row stats-filter-row'>
        <SoftChip label='全部宝贝' active={!selectedChildId} onClick={() => setChildFilter(undefined)} />
        {children.map((child) => <SoftChip key={child.id} label={child.name} active={selectedChildId === child.id} onClick={() => setChildFilter(child.id)} />)}
      </View>
      <StickerCard className='stats-total-card'>
        <View className='stats-medal'>
          <Icon name='medal' size={24} className='line-icon' />
        </View>
        <View>
          <Text className='stats-total-value'>{formatMoney(totalPaid)}</Text>
          <Text className='stats-total-label'>{selectedChild ? `${selectedChild.name}累计培训缴费` : '家庭累计培训缴费'}</Text>
        </View>
      </StickerCard>
      <SectionTitle title='费用去向' />
      <StickerCard className='stats-direction-card'>
        <View className='stats-direction-grid'>
          <View className='stats-direction-item'>
            <View className='stats-dot stats-dot-primary' />
            <Text className='stats-direction-label'>已消耗价值</Text>
            <Text className='stats-direction-value'>{formatMoney(consumedValue)}</Text>
            <Text className='stats-direction-note'>{usedHours} 节已消耗</Text>
          </View>
          <View className='stats-direction-divider' />
          <View className='stats-direction-item'>
            <View className='stats-dot stats-dot-sage' />
            <Text className='stats-direction-label'>剩余课时价值</Text>
            <Text className='stats-direction-value'>{formatMoney(scopedRemainingValue)}</Text>
            <Text className='stats-direction-note'>{Math.max(0, totalHours - usedHours)} 节待消耗</Text>
          </View>
        </View>
        <View className='stats-split-progress'>
          <View className='stats-split-progress-consumed' style={{ width: `${Math.min(100, Math.max(0, consumedPercent))}%` }} />
          <View className='stats-split-progress-remaining' style={{ width: `${Math.min(100, Math.max(0, remainingPercent))}%` }} />
        </View>
        <Text className='stats-direction-copy'>
          累计缴费 {formatMoney(totalPaid)}，其中已消耗约 {formatMoney(consumedValue)}，剩余课时价值约 {formatMoney(scopedRemainingValue)}。
        </Text>
      </StickerCard>
      <SectionTitle title='班级费用明细' />
      {visibleClasses.length === 0 && <EmptyState text='还没有可统计的班级费用' />}
      {visibleClasses.map((cls) => {
        const item = breakdownByClassId.get(cls.id)
        const perLesson = cls.totalHours > 0 ? cls.totalFee / cls.totalHours : 0
        const usedPercent = cls.totalHours > 0 ? (cls.usedHours / cls.totalHours) * 100 : 0
        const childName = children.find((child) => child.id === cls.childId)?.name
        return (
        <StickerCard key={cls.id} className='stats-class-card'>
          <View className='stats-class-head'>
            <View className='stats-class-icon'>
              <Icon name='book-open' size={20} className='line-icon' />
            </View>
            <View className='stats-class-main'>
              <Text className='stats-class-title'>{cls.courseName}</Text>
              <Text className='stats-class-subtitle'>{[childName, cls.institutionName].filter(Boolean).join(' · ')}</Text>
            </View>
            <Text className='stats-class-fee'>{formatMoney(cls.totalFee)}</Text>
          </View>
          <OrganicProgressBar
            value={usedPercent}
            fillColor='#C66B3D'
            trackColor='rgba(198, 107, 61, 0.18)'
            height={14}
          />
          <View className='stats-class-meta'>
            <Text>已消耗 {formatMoney(item?.cost ?? perLesson * cls.usedHours)}</Text>
            <Text>剩余 {formatMoney(perLesson * cls.remainingHours)}</Text>
          </View>
          <Text className='stats-class-summary'>{cls.usedHours}/{cls.totalHours} 课时已消耗 · {formatMoney(perLesson)}/课</Text>
          {(item?.attendedLessons || item?.leaveLessons) ? (
            <Text className='stats-class-subnote'>本月已上 {item?.attendedLessons ?? 0} 节，请假 {item?.leaveLessons ?? 0} 节</Text>
          ) : null}
          <OrganicProgressBar
            value={totalHours > 0 ? (cls.totalHours / totalHours) * 100 : 0}
            fillColor='#8B9D83'
            trackColor='rgba(139, 157, 131, 0.18)'
            height={10}
          />
        </StickerCard>
        )
      })}
      <StickerCard className='stats-note-card'>
        <Text>计算说明：费用统计按班级总费用与总课时折算单课价格，结合已完成课程累计。</Text>
        <Text>本月已消耗 {money(statistics?.totalCost ?? 0)}，已上 {statistics?.totalAttendedLessons ?? 0} 节，请假 {statistics?.totalLeaveLessons ?? 0} 节。</Text>
      </StickerCard>
    </View>
  )
}

function formatMoney(value: number): string {
  return `¥${Math.round(value)}`
}

function MeTab() {
  const children = useChildStore((state) => state.children)
  const removeChild = useChildStore((state) => state.removeChild)
  const logout = useAuthStore((state) => state.logout)
  const phone = useAuthStore((state) => state.phone)

  const confirmRemove = async (childId: string, name: string) => {
    const result = await Taro.showModal({ title: `确认删除 ${name} 吗？`, content: '关联的班级、课表和考勤记录也会一起删除。' })
    if (result.confirm) await removeChild(childId)
  }

  return (
    <View className='me-page'>
      <View className='profile-card'>
        <ChildAvatar name={phone ?? '课时管家'} size='lg' />
        <View className='profile-main'>
          <Text className='profile-phone'>{phone ?? '-'}</Text>
          <Text className='profile-subtitle'>家庭账号</Text>
        </View>
        <Icon name='chevron-right' size={18} className='chevron-icon profile-chevron' />
      </View>
      <SectionTitle title='我的宝贝' />
      <StickerCard className='children-card'>
      {children.map((child) => (
          <View className='child-row' key={child.id}>
            <ChildAvatar child={child} />
            <View className='child-main'><Text className='card-title'>{child.name}</Text><Text className='card-subtitle'>{child.age ? `${child.age} 岁` : '未填写年龄'}</Text></View>
            <Button className='outline-button danger' onClick={() => confirmRemove(child.id, child.name)}>删除</Button>
          </View>
      ))}
        <Button className='add-child-button' onClick={() => Taro.navigateTo({ url: '/pages/add-child/index' })}>
          <Icon name='plus' size={16} className='button-plus' />
          <Text>添加宝贝</Text>
        </Button>
      </StickerCard>
      <SectionTitle title='设置' />
      <StickerCard className='settings-card'>
        <MenuItem text='家庭共享' note='邀请爸爸' icon='family' onClick={() => Taro.navigateTo({ url: '/pages/family-sharing/index' })} />
        <MenuItem text='数据导出' note='CSV' icon='export' onClick={() => Taro.navigateTo({ url: '/pages/data-export/index' })} />
        <MenuItem text='上课提醒设置' note='提醒偏好' icon='reminder' onClick={() => Taro.navigateTo({ url: '/pages/reminder-settings/index' })} />
        <MenuItem text='主题偏好' note='皮肤切换' icon='theme' onClick={() => Taro.navigateTo({ url: '/pages/theme-settings/index' })} />
      </StickerCard>
      <Button className='logout-button' onClick={logout}>退出登录</Button>
    </View>
  )
}

function MenuItem({ text, note, icon, onClick }: { text: string; note?: string; icon: string; onClick: () => void }) {
  return (
    <View className='menu-item' onClick={onClick}>
      <View className={`menu-icon menu-icon-${icon}`}>
        <Icon
          name={icon === 'family' ? 'users-round' : icon === 'export' ? 'download' : icon === 'reminder' ? 'bell' : 'palette'}
          size={18}
        />
      </View>
      <View className='menu-main'>
        <Text className='menu-title'>{text}</Text>
        {note && <Text className='menu-note'>{note}</Text>}
      </View>
      <Icon name='chevron-right' size={16} className='menu-arrow' />
    </View>
  )
}

function HomeLessonRow({ lesson }: { lesson: Lesson }) {
  const classes = useClassStore((state) => state.classes)
  const cls = classes.find((item) => item.id === lesson.classId)
  return (
    <View className='home-lesson-row' onClick={() => cls && Taro.navigateTo({ url: `/pages/class-detail/index?classId=${cls.id}&lessonId=${lesson.id}` })}>
      <View className='home-lesson-icon'>
        <Icon name='book-open' size={20} className='line-icon' />
      </View>
      <View className='home-lesson-main'>
        <Text className='home-lesson-title'>{cls?.courseName ?? cls?.className ?? '课程'}</Text>
        <Text className='home-lesson-meta'>{homeLessonMeta(lesson, cls)}</Text>
      </View>
      <Icon name='chevron-right' size={18} className='chevron-icon' />
    </View>
  )
}

function homeLessonMeta(lesson: Lesson, cls?: TrainingClass): string {
  return [
    formatDate(lesson.scheduledDate),
    formatTimeRange(lesson.scheduledDate, lesson.scheduledEndDate),
    cls?.courseName
  ].filter(Boolean).join(' · ')
}

function lessonEndTime(lesson: Lesson): number {
  return toTimestamp(lesson.scheduledEndDate ?? lesson.scheduledDate)
}

function LessonRow({ lesson }: { lesson: Lesson }) {
  const classes = useClassStore((state) => state.classes)
  const cls = classes.find((item) => item.id === lesson.classId)
  const displayState = lessonScheduleDisplayState(lesson)
  return (
    <StickerCard className={`schedule-lesson-card schedule-lesson-card-${displayState}`} onClick={() => Taro.navigateTo({ url: `/pages/class-detail/index?classId=${lesson.classId}&lessonId=${lesson.id}` })}>
      <View className='card-row'>
        <View>
          <Text className='card-title'>{cls?.courseName ?? '课程'}</Text>
          <Text className='card-subtitle'>{formatDate(lesson.scheduledDate)} · {formatTimeRange(lesson.scheduledDate, lesson.scheduledEndDate)}</Text>
        </View>
        <Text className={`status ${lessonStatusClassName(lesson, displayState)}`}>{lessonStatusText(lesson, displayState)}</Text>
      </View>
      <Text className='card-subtitle'>{cls ? `${cls.institutionName} · ${classStatusText(cls.status)}` : lesson.classId}</Text>
    </StickerCard>
  )
}

function lessonScheduleDisplayState(lesson: Lesson): 'today-active' | 'today-ended' | 'upcoming' {
  if (!isLessonToday(lesson)) return 'upcoming'
  return lessonEndTime(lesson) >= Date.now() ? 'today-active' : 'today-ended'
}

function lessonStatusText(lesson: Lesson, displayState: 'today-active' | 'today-ended' | 'upcoming'): string {
  if (displayState === 'today-ended') return '今日已结束'
  if (displayState === 'today-active') return '今日课程'
  return lessonDisplayStatus(lesson)
}

function lessonStatusClassName(lesson: Lesson, displayState: 'today-active' | 'today-ended' | 'upcoming'): string {
  if (displayState === 'today-ended') return 'lesson-today-ended'
  if (displayState === 'today-active') return 'lesson-today-active'
  return `lesson-${lesson.status}`
}

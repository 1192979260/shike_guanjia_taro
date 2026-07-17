import { useEffect, useMemo, useState } from 'react'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { Button, Image, ScrollView, Text, View } from '@tarojs/components'
import { EmptyState, ErrorView, Icon, OrganicProgressBar, PageShell, RouteLoading, SectionTitle, SoftChip, StickerCard, useCustomNavClearance } from '@/components'
import type { Child, FamilyMember, Lesson, TrainingClass, User } from '@/models'
import { useAuthStore } from '@/store/auth-store'
import { useChildStore } from '@/store/child-store'
import { useClassStore } from '@/store/class-store'
import { useCostStore } from '@/store/cost-store'
import { useLessonStore } from '@/store/lesson-store'
import { useReminderStore } from '@/store/reminder-store'
import { useDataSyncStore } from '@/store/data-sync-store'
import { useThemeStore } from '@/store/theme-store'
import { money } from '@/utils/format'
import { formatDate, formatTimeRange, toTimestamp } from '@/utils/date'
import { isLessonActionable, isLessonCheckedIn, isLessonToday, lessonDisplayStatus } from '@/utils/lesson-flow'
import { childClassCardThemeStyle, childMarkerColor } from '@/utils/child-theme'
import { classIconName } from '@/utils/class-icons'
import { filterScheduleLessons, isClassSchedulable, isLessonVisibleInSchedule, scheduleChildMarkersForDay } from '@/utils/schedule-visibility'
import './index.scss'

const fatherAvatar = require('../../assets/images/father.jpg') as string
const motherAvatar = require('../../assets/images/mother.jpg') as string
const boyAvatar = require('../../assets/images/boy.jpg') as string
const girlAvatar = require('../../assets/images/girl.jpg') as string
const tabs = ['首页', '课表', '班级', '统计', '我的']
const tabIcons = ['house', 'calendar-days', 'library', 'chart-column', 'user-round']
const tabSubtitles = ['今日课程总览', '未来 3 天课程安排', '班级与课时进度', '培训开支统计', '家庭与账号设置']

export default function HomePage() {
  const [tab, setTab] = useState(0)
  const [scheduleRefreshKey, setScheduleRefreshKey] = useState(0)
  const customNavClearance = useCustomNavClearance()
  const restoreSession = useAuthStore((state) => state.restoreSession)
  const isInitialized = useAuthStore((state) => state.isInitialized)
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn)
  const onboardingDone = useAuthStore((state) => state.onboardingDone)
  const loadChildren = useChildStore((state) => state.loadChildren)
  const children = useChildStore((state) => state.children)
  const loadClasses = useClassStore((state) => state.loadClasses)
  const loadExpenseView = useCostStore((state) => state.loadExpenseView)
  const loadLessons = useLessonStore((state) => state.loadLessons)
  const loadHomeLessons = useLessonStore((state) => state.loadHomeLessons)
  const loadUpcomingLessons = useLessonStore((state) => state.loadUpcomingLessons)
  const initReminder = useReminderStore((state) => state.init)
  const syncReminder = useReminderStore((state) => state.syncFromServer)
  const syncTheme = useThemeStore((state) => state.syncFromServer)
  const user = useAuthStore((state) => state.user)
  const family = useAuthStore((state) => state.family)
  const selectedChildId = useClassStore((state) => state.selectedChildId)
  const refreshVersion = useDataSyncStore((state) => state.refreshVersion)
  const headerChild = selectedChildId ? children.find((child) => child.id === selectedChildId) : undefined
  const headerAvatar = headerChild ? childAvatarImage(headerChild) : parentAvatarImage(user, family?.members)

  useEffect(() => {
    restoreSession()
  }, [restoreSession])

  const refreshActiveTabData = async (activeTab = tab) => {
    if (activeTab === 0) {
      // Home owns today's lessons and backfill lessons via /api/lessons/home.
      // Calling loadLessons() here introduces a race that can overwrite
      // needsBackfillLessons with a narrower date-range result.
      await Promise.all([loadChildren(), loadClasses(), loadHomeLessons(), loadUpcomingLessons(3, selectedChildId), initReminder(), syncReminder(), syncTheme()])
      return
    }
    if (activeTab === 1) {
      await Promise.all([loadChildren(), loadClasses(), loadHomeLessons(), loadUpcomingLessons(2, selectedChildId), initReminder(), syncReminder(), syncTheme()])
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
      Taro.reLaunch({ url: onboardingDone ? '/pages/login/index' : '/pages/onboarding/index' })
      return
    }
    refreshActiveTabData()
  }, [isInitialized, isLoggedIn, onboardingDone, tab, refreshVersion, selectedChildId, loadHomeLessons, loadLessons, loadUpcomingLessons, loadChildren, loadClasses, loadExpenseView, initReminder, syncReminder])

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

  const switchHomeTab = (index: number) => {
    if (index === 1) setScheduleRefreshKey((value) => value + 1)
    setTab(index)
  }

  if (!isInitialized || !isLoggedIn) {
    return <RouteLoading text='Loading' />
  }

  return (
    <PageShell
      title={tab === 0 ? undefined : tab === 4 ? '个人中心' : '课时管家'}
      subtitle={tab === 0 ? undefined : tabSubtitles[tab]}
      subtitleProminent
      className={`home-shell home-shell-tab-${tab}`}
      titlePrefix={tab === 1 || tab === 2 || tab === 3 ? (
        <View className='lesson-header-avatar'>
          <Image className='lesson-header-avatar-image' src={headerAvatar} mode='aspectFill' />
        </View>
      ) : undefined}
      style={{ '--home-nav-clearance': `${customNavClearance}px`, paddingTop: 0 } as React.CSSProperties}
    >
      <View className='tab-panels'>
        <View className={`tab-panel ${tab === 0 ? 'tab-panel-active' : ''}`}>
          <DashboardTab />
        </View>
        <View className={`tab-panel ${tab === 1 ? 'tab-panel-active' : ''}`}>
          <ScheduleTab key={scheduleRefreshKey} active={tab === 1} />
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
          <View key={item} className={`bottom-tab ${tab === index ? 'bottom-tab-active' : ''}`} onClick={() => switchHomeTab(index)}>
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
  const upcomingLessons = useLessonStore((state) => state.upcomingLessons)
  const classes = useClassStore((state) => state.classes)
  const children = useChildStore((state) => state.children)
  const selectedChildId = useClassStore((state) => state.selectedChildId)
  const setChildFilter = useClassStore((state) => state.setChildFilter)
  const user = useAuthStore((state) => state.user)
  const family = useAuthStore((state) => state.family)
  const active = classes.filter((item) => item.status === 'active')
  const selectedChild = children.find((child) => child.id === selectedChildId)
  const accountLabel = parentAccountLabel(user, family?.members)
  const headerName = selectedChild ? `${selectedChild.name}家长` : accountLabel
  const avatar = parentAvatarImage(user, family?.members)
  const visibleTodayLessons = filterScheduleLessons(todayLessons, classes, selectedChildId)
  const visibleNeedsBackfillLessons = needsBackfillLessons.filter((lesson) => {
    if (!selectedChildId) return true
    const cls = classes.find((item) => item.id === lesson.classId)
    return cls?.childId === selectedChildId
  })
  const visibleUpcomingLessons = filterScheduleLessons(upcomingLessons, classes, selectedChildId)
  const now = Date.now()
  const scheduledTodayLessons = visibleTodayLessons.filter((item) => isLessonActionable(item))
  const nextLesson = scheduledTodayLessons.find((item) => lessonEndTime(item) >= now)
  const overdueLessons = visibleNeedsBackfillLessons
  const nextLessonClass = nextLesson ? classes.find((item) => item.id === nextLesson.classId) : undefined
  const nextLessonChild = nextLessonClass ? children.find((child) => child.id === nextLessonClass.childId) : undefined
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
  const nextLessonProgress = nextLessonClass && nextLessonClass.totalHours > 0
    ? (nextLessonClass.usedHours / nextLessonClass.totalHours) * 100
    : undefined

  return (
    <View className='home-page'>
      <View className='home-top-bar'>
        <View className='home-user'>
          <View className='home-avatar-wrap'>
            <Image className='home-avatar-image' src={avatar} mode='aspectFill' />
            <View className='home-avatar-status' />
          </View>
          <View className='home-user-copy'>
            <Text className='home-greeting'>早上好！</Text>
            <Text className='home-name'>{headerName}</Text>
          </View>
        </View>
      </View>
      <View className='chip-row home-filter-row'>
        <SoftChip label='全部宝贝' active={!selectedChildId} onClick={() => setChildFilter(undefined)} />
        {children.map((child) => <SoftChip key={child.id} label={child.name} active={selectedChildId === child.id} onClick={() => setChildFilter(child.id)} />)}
        <SoftChip label='+' onClick={() => Taro.navigateTo({ url: '/pages/add-child/index' })} />
      </View>
      <View className='home-section-heading'>
        <Text className='today-label'>今日旅程</Text>
      </View>
      <StickerCard className='today-card' style={childClassCardThemeStyle(nextLessonChild)} onClick={openTodayLesson}>
        
        <View className='today-main'>
          <Text className='today-title'>{nextLessonTitle}</Text>
          <Text className='today-meta'>{nextLessonMeta}</Text>
          {nextLessonProgress !== undefined && (
            <View className='today-progress-wrap'>
              <OrganicProgressBar value={nextLessonProgress} />
            </View>
          )}
        </View>
      </StickerCard>
      {classes.length > 0 && overdueLessons.length > 0 && (
        <>
          <SectionTitle title='待补打卡' note={`${overdueLessons.length} 节待处理`} />
          {overdueLessons.map((lesson) => <HomeLessonRow key={lesson.id} lesson={lesson} />)}
        </>
      )}
      <SectionTitle title='未来 3 天' note={`${visibleUpcomingLessons.length} 节课`} />
      <HomeUpcomingTimeline lessons={visibleUpcomingLessons} />
    </View>
  )
}

function HomeUpcomingTimeline({ lessons }: { lessons: Lesson[] }) {
  const days = nextDays(3)
  return (
    <View className='home-upcoming-list'>
      {days.map((day, index) => {
        const dayLessons = lessons.filter((lesson) => isSameLocalDay(lesson.scheduledDate, day))
        return (
          <View key={day.toISOString()} className='home-upcoming-day'>
            <View className='home-upcoming-date-column'>
              <View className='home-upcoming-date'>
                <Text className='home-upcoming-weekday'>{weekdayText(day)}</Text>
                <Text className='home-upcoming-daynum'>{day.getDate()}</Text>
              </View>
              {index < days.length - 1 && <View className='home-upcoming-line' />}
            </View>
            <View className='home-upcoming-cards'>
              {dayLessons.length === 0
                ? <View className='home-upcoming-empty'><Text>今日无课</Text></View>
                : dayLessons.map((lesson) => <HomeUpcomingLessonCard key={lesson.id} lesson={lesson} />)}
            </View>
          </View>
        )
      })}
    </View>
  )
}

function HomeUpcomingLessonCard({ lesson }: { lesson: Lesson }) {
  const classes = useClassStore((state) => state.classes)
  const children = useChildStore((state) => state.children)
  const reminderSettings = useReminderStore((state) => state.settings)
  const subscribedLessonIds = useReminderStore((state) => state.subscribedLessonIds)
  const subscribeLessonReminders = useReminderStore((state) => state.subscribeLessonReminders)
  const [subscribingLessonId, setSubscribingLessonId] = useState<string>()
  const cls = classes.find((item) => item.id === lesson.classId)
  const child = cls ? children.find((item) => item.id === cls.childId) : undefined
  const title = cls?.courseName ?? cls?.className ?? '课程'
  const meta = [formatTimeRange(lesson.scheduledDate, lesson.scheduledEndDate), cls?.institutionName].filter(Boolean).join(' · ')
  const isSubscribed = subscribedLessonIds.includes(lesson.id)
  const canSubscribe = isClassSchedulable(cls) && isLessonActionable(lesson) && toTimestamp(lesson.scheduledDate) > Date.now()
  const subscribeLesson = async (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (isSubscribed) return
    if (!reminderSettings.enabled) {
      Taro.showToast({ title: '请先启用提醒', icon: 'none' })
      return
    }
    setSubscribingLessonId(lesson.id)
    try {
      const ok = await subscribeLessonReminders([lesson])
      if (ok) Taro.showToast({ title: '已订阅提醒', icon: 'none' })
    } finally {
      setSubscribingLessonId(undefined)
    }
  }
  return (
    <View className='home-upcoming-card' style={childClassCardThemeStyle(child)} onClick={() => Taro.navigateTo({ url: `/pages/class-detail/index?classId=${lesson.classId}&lessonId=${lesson.id}` })}>
      <View className='home-upcoming-icon'>
        <Icon name={classIconName(cls?.icon)} size={22} />
      </View>
      <View className='home-upcoming-main'>
        <Text className='home-upcoming-title'>{title}</Text>
        <Text className='home-upcoming-meta'>{meta}</Text>
      </View>
      {isSubscribed
        ? <Text className='lesson-reminder-status lesson-reminder-status-on'>已订阅</Text>
        : canSubscribe && (
          <Button className='lesson-card-reminder-button' loading={subscribingLessonId === lesson.id} onClick={subscribeLesson}>
            订阅
          </Button>
        )}
    </View>
  )
}

function ScheduleTab({ active }: { active: boolean }) {
  const children = useChildStore((state) => state.children)
  const selectedChildId = useClassStore((state) => state.selectedChildId)
  const setChildFilter = useClassStore((state) => state.setChildFilter)
  const lessons = useLessonStore((state) => state.lessons)
  const loadScheduleLessons = useLessonStore((state) => state.loadLessons)
  const classes = useClassStore((state) => state.classes)
  const selectedChild = children.find((child) => child.id === selectedChildId)
  const [selectedDate, setSelectedDate] = useState(() => startOfLocalDay(new Date()))
  const [visibleMonth, setVisibleMonth] = useState(() => startOfLocalMonth(new Date()))
  const dateStripDays = useMemo(() => scheduleMonthDays(visibleMonth), [visibleMonth])
  const selectedDateIndex = Math.max(0, dateStripDays.findIndex((day) => isSameLocalDate(day, selectedDate)))
  const dateStripScrollLeft = Math.max(0, selectedDateIndex * 60 - 16)
  const selectedDateTitle = isSameLocalDate(selectedDate, new Date())
    ? '今日课程'
    : `${selectedDate.getMonth() + 1}月${selectedDate.getDate()}日课程`

  useEffect(() => {
    if (!active) return
    loadScheduleLessons({
      startFrom: startOfLocalMonth(visibleMonth),
      endAt: endOfLocalMonth(visibleMonth),
      childId: selectedChildId
    })
  }, [active, loadScheduleLessons, selectedChildId, visibleMonth])

  const visibleLessons = useMemo(() => {
    return lessons.filter((lesson) => {
      if (!isSameLocalDay(lesson.scheduledDate, selectedDate)) return false
      return isLessonVisibleInSchedule(lesson, classes, selectedChildId)
    })
  }, [classes, lessons, selectedChildId, selectedDate])
  const nextLesson = visibleLessons.find((lesson) => lessonEndTime(lesson) >= Date.now())
  const switchMonth = (offset: number) => {
    const nextMonth = addLocalMonths(visibleMonth, offset)
    setVisibleMonth(nextMonth)
    setSelectedDate(defaultScheduleDateForMonth(nextMonth))
  }

  return (
    <View className='schedule-page'>
      <View className='schedule-month-row'>
        <Text className='schedule-month-title'>{visibleMonth.getFullYear()}年{visibleMonth.getMonth() + 1}月</Text>
        <View className='schedule-month-arrows'>
          <View className='schedule-month-button' onClick={() => switchMonth(-1)}>
            <Icon name='chevron-left' size={18} className='schedule-month-arrow' />
          </View>
          <View className='schedule-month-button' onClick={() => switchMonth(1)}>
            <Icon name='chevron-right' size={18} className='schedule-month-arrow' />
          </View>
        </View>
      </View>
      <ScrollView className='schedule-date-strip' scrollX scrollWithAnimation scrollLeft={dateStripScrollLeft}>
        {dateStripDays.map((day) => {
          const isActive = isSameLocalDate(day, selectedDate)
          const childMarkers = scheduleChildMarkersForDay(day, lessons, classes, children, selectedChildId)
          return (
            <View id={`schedule-date-${localDateKey(day)}`} key={localDateKey(day)} className={`schedule-date-card ${isActive ? 'schedule-date-card-active' : ''}`} onClick={() => setSelectedDate(startOfLocalDay(day))}>
              <Text className='schedule-date-weekday'>{weekdayText(day)}</Text>
              <Text className='schedule-date-daynum'>{day.getDate()}</Text>
              <View className='schedule-date-dots'>
                {childMarkers.map((marker) => (
                  <View key={marker.childId} className='schedule-date-dot schedule-date-dot-on' style={{ background: marker.color }} />
                ))}
              </View>
            </View>
          )
        })}
      </ScrollView>
      <View className='chip-row schedule-child-filter'>
        <SoftChip label='全部宝贝' active={!selectedChildId} onClick={() => setChildFilter(undefined)} />
        {children.map((child) => <SoftChip key={child.id} label={child.name} active={selectedChildId === child.id} onClick={() => setChildFilter(child.id)} />)}
      </View>
      <SectionTitle title={selectedChild ? `${selectedChild.name}${selectedDateTitle}` : selectedDateTitle} note={`${visibleLessons.length} 节课`} />
      {visibleLessons.length === 0 && <EmptyState text={selectedChild ? `${selectedChild.name}当天暂无课程` : '当天暂无课程'} />}
      <View className='schedule-lesson-list'>
        {visibleLessons.map((lesson) => <LessonRow key={lesson.id} lesson={lesson} isNext={lesson.id === nextLesson?.id} />)}
      </View>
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
  const classes = filteredClasses()
  const activeClasses = classes.filter((cls) => cls.status === 'active' || cls.status === 'paused')
  const activeCount = activeClasses.length
  const endedClasses = classes.filter((cls) => cls.status === 'ended')
  const hasAnyClass = useClassStore((state) => state.classes).length > 0
  const [menuClass, setMenuClass] = useState<TrainingClass>()

  const childForClass = (cls: TrainingClass) => children.find((child) => child.id === cls.childId)

  return (
    <View className='classes-page'>
      <View className='classes-section-head'>
        <View>
          <Text className='classes-title'>进行中的班级</Text>
          {hasAnyClass && <Text className='classes-count'>共 {activeCount} 个进行中班级</Text>}
        </View>
        <Icon name='list-filter' size={24} className='classes-filter-icon' />
      </View>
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
          child={childForClass(cls)}
          onOpen={() => Taro.navigateTo({ url: `/pages/class-detail/index?classId=${cls.id}` })}
          onMore={() => setMenuClass(cls)}
        />
      ))}
      {endedClasses.length > 0 && <SectionTitle title='已结束' />}
      {endedClasses.map((cls) => (
        <ClassListCard
          key={cls.id}
          cls={cls}
          child={childForClass(cls)}
          onOpen={() => Taro.navigateTo({ url: `/pages/class-detail/index?classId=${cls.id}` })}
          onMore={() => setMenuClass(cls)}
        />
      ))}
      <Button className='classes-fab' onClick={() => Taro.navigateTo({ url: '/pages/class-form/index?mode=create' })}>
        <Icon name='plus' size={36} className='classes-fab-icon' />
      </Button>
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

function ClassListCard({ cls, child, onOpen, onMore }: { cls: TrainingClass; child?: Child; onOpen: () => void; onMore: () => void }) {
  const pauseClass = useClassStore((state) => state.pauseClass)
  const resumeClass = useClassStore((state) => state.resumeClass)
  const usedPercent = cls.totalHours > 0 ? (cls.usedHours / cls.totalHours) * 100 : 0
  const perLesson = cls.totalHours > 0 ? cls.totalFee / cls.totalHours : 0
  const canTogglePause = cls.status === 'active' || cls.status === 'paused'
  const primaryActionText = cls.status === 'paused' ? '恢复' : cls.status === 'ended' ? '查看' : '暂停'
  const primaryActionIcon = cls.status === 'paused' ? 'circle-play' : cls.status === 'ended' ? 'eye' : 'circle-pause'
  const togglePause = async (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (!canTogglePause) {
      onOpen()
      return
    }
    if (cls.status === 'paused') {
      await resumeClass(cls.id)
      Taro.showToast({ title: '已恢复课程', icon: 'none' })
      return
    }
    await pauseClass(cls.id)
    Taro.showToast({ title: '已暂停课程', icon: 'none' })
  }
  return (
    <StickerCard className={`class-list-card class-list-card-${cls.status}`} style={childClassCardThemeStyle(child)}>
      {cls.status === 'paused' && <Text className='class-paused-badge'>已暂停</Text>}
      <View className='class-card-top' onClick={onOpen}>
        <View className='class-course-icon'>
          <Icon name={classIconName(cls.icon)} size={24} />
        </View>
        <View className='class-card-main'>
          <Text className='class-card-title'>{cls.courseName}</Text>
          <Text className='class-card-subtitle'>{cls.institutionName}</Text>
          {child?.name && <Text className='class-card-child'>{child.name}</Text>}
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
        <Button className='checkin-button' onClick={togglePause}>
          <Icon name={primaryActionIcon} size={18} className='mini-check-icon' />
          <Text>{primaryActionText}</Text>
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
        <View className='sheet-option-grid'>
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
        </View>
        <View className='sheet-note'>
          <Icon name='info' size={18} className='sheet-note-icon' />
          <Text>续班或修改课时数可自动同步至课程计划</Text>
        </View>
      </View>
    </View>
  )
}

function SheetOption({ icon, title, onClick }: { icon: string; title: string; onClick: () => void }) {
  const iconName = icon === 'edit' ? 'file-pen-line' : icon === 'renew' ? 'refresh-cw' : icon === 'pause' ? 'circle-pause' : icon === 'play' ? 'circle-play' : 'trash-2'

  return (
    <View className={`sheet-option sheet-option-${icon}`} onClick={onClick}>
      <View className='sheet-option-icon'>
        <Icon
          name={iconName}
          size={24}
          className='line-icon'
        />
      </View>
      <Text className='sheet-option-label'>{title}</Text>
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
      <StickerCard className='stats-total-card' style={childClassCardThemeStyle(selectedChild)}>
        <View className='stats-medal'>
          <Icon name='wallet-cards' size={34} className='stats-yuan-icon' />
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
        const child = children.find((item) => item.id === cls.childId)
        const childName = child?.name
        return (
          <StickerCard key={cls.id} className='stats-class-card' style={childClassCardThemeStyle(child)}>
            <View className='stats-class-head'>
              <View className='stats-class-icon'>
                <Icon name={classIconName(cls.icon)} size={26} />
              </View>
              <View className='stats-class-main'>
                <Text className='stats-class-title'>{cls.courseName}</Text>
                <Text className='stats-class-subtitle'>{[childName, cls.institutionName].filter(Boolean).join(' · ')}</Text>
              </View>
              <Text className='stats-class-fee'>{formatMoney(cls.totalFee)}</Text>
            </View>
            <OrganicProgressBar value={usedPercent} height={14} />
            <View className='stats-class-meta'>
              <Text>已消耗 {formatMoney(item?.cost ?? perLesson * cls.usedHours)}</Text>
              <Text>剩余 {formatMoney(perLesson * cls.remainingHours)}</Text>
            </View>
            <Text className='stats-class-summary'>{cls.usedHours}/{cls.totalHours} 课时已消耗 · {formatMoney(perLesson)}/课</Text>
            {(item?.attendedLessons || item?.leaveLessons) ? (
              <Text className='stats-class-subnote'>本月已上 {item?.attendedLessons ?? 0} 节，请假 {item?.leaveLessons ?? 0} 节</Text>
            ) : null}
            <OrganicProgressBar value={totalHours > 0 ? (cls.totalHours / totalHours) * 100 : 0} height={10} />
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
  const user = useAuthStore((state) => state.user)
  const family = useAuthStore((state) => state.family)
  const userRelation = parentRelation(user, family?.members)
  const inviteRelation = userRelation === 'father' ? '妈妈' : '爸爸'
  const accountLabel = parentAccountLabel(user, family?.members)
  const profileAvatar = parentAvatarImage(user, family?.members)

  const confirmRemove = async (childId: string, name: string) => {
    const result = await Taro.showModal({ title: `确认删除 ${name} 吗？`, content: '关联的班级、课表和考勤记录也会一起删除。' })
    if (result.confirm) await removeChild(childId)
  }

  return (
    <View className='me-page'>
      <View className='profile-card'>
        <Image className='profile-avatar-image' src={profileAvatar} mode='aspectFill' />
        <View className='profile-main'>
          <Text className='profile-phone'>{phone ?? '未登录账号'}</Text>
          <Text className='profile-subtitle'>{accountLabel}</Text>
        </View>
      </View>
      <SectionTitle title='我的宝贝' />
      <View className='children-card children-grid-card'>
        <View className='children-grid'>
          {children.map((child) => (
            <View className='child-profile-card' key={child.id} onClick={() => Taro.navigateTo({ url: `/pages/add-child/index?childId=${child.id}` })}>
              <View className='child-profile-avatar-wrap' style={{ background: `${childMarkerColor(child)}22` }}>
                <Image className='child-profile-avatar' src={childAvatarImage(child)} mode='aspectFill' />
                <View className='child-profile-color-dot' style={{ background: childMarkerColor(child) }} />
              </View>
              <Text className='child-profile-name'>{child.name}</Text>
              <Text className='child-profile-meta'>{childMetaText(child)}</Text>
              <Button
                className='child-delete-button'
                onClick={(event) => {
                  event.stopPropagation()
                  confirmRemove(child.id, child.name)
                }}
              >
                <Icon name='trash-2' size={14} />
              </Button>
            </View>
          ))}
          <View className='child-profile-card child-profile-card-add' onClick={() => Taro.navigateTo({ url: '/pages/add-child/index' })}>
            <View className='child-add-icon'>
              <Icon name='plus' size={28} />
            </View>
            <Text className='child-profile-name'>添加宝贝</Text>
            {/* <Text className='child-profile-meta'>新增成员</Text> */}
          </View>
        </View>
      </View>
      <SectionTitle title='设置' />
      <StickerCard className='settings-card'>
        <MenuItem text='家庭共享' note={`邀请${inviteRelation}`} icon='family' onClick={() => Taro.navigateTo({ url: '/pages/family-sharing/index' })} />
        <MenuItem text='数据导出' note='CSV' icon='export' onClick={() => Taro.navigateTo({ url: '/pages/data-export/index' })} />
        <MenuItem text='上课提醒设置' note='提醒偏好' icon='reminder' onClick={() => Taro.navigateTo({ url: '/pages/reminder-settings/index' })} />
        <MenuItem text='用户服务协议' note='服务条款' icon='service' onClick={() => Taro.navigateTo({ url: '/pages/service/index' })} />
        <MenuItem text='隐私政策' note='数据保护' icon='privacy' onClick={() => Taro.navigateTo({ url: '/pages/privacy/index' })} />
      </StickerCard>
      <Button className='logout-button' onClick={logout}>退出登录</Button>
    </View>
  )
}

function childMetaText(child: Child): string {
  const gender = child.gender === 'male' ? '男孩' : child.gender === 'female' ? '女孩' : undefined
  const age = child.age === undefined || child.age === null ? undefined : `${child.age}岁`
  return [gender, age].filter(Boolean).join(' · ') || '未填写年龄'
}

function MenuItem({ text, note, icon, onClick }: { text: string; note?: string; icon: string; onClick: () => void }) {
  const iconName = icon === 'family'
    ? 'users-round'
    : icon === 'export'
      ? 'download'
      : icon === 'service'
        ? 'scroll-text'
        : icon === 'privacy'
          ? 'shield-check'
          : 'bell'
  return (
    <View className='menu-item' onClick={onClick}>
      <View className={`menu-icon menu-icon-${icon}`}>
        <Icon name={iconName} size={20} />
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
  const children = useChildStore((state) => state.children)
  const cls = classes.find((item) => item.id === lesson.classId)
  const child = cls ? children.find((item) => item.id === cls.childId) : undefined
  return (
    <View className='home-lesson-row' style={childClassCardThemeStyle(child)} onClick={() => cls && Taro.navigateTo({ url: `/pages/class-detail/index?classId=${cls.id}&lessonId=${lesson.id}` })}>
      <View className='home-lesson-icon'>
        <Icon name={classIconName(cls?.icon)} size={22} />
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

function nextDays(count: number): Date[] {
  const today = new Date()
  return Array.from({ length: count }, (_, index) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + index + 1)
  )
}

function isSameLocalDay(value: string, day: Date): boolean {
  const date = new Date(toTimestamp(value))
  return isSameLocalDate(date, day)
}

function isSameLocalDate(left: Date, right: Date): boolean {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate()
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

function weekdayText(day: Date): string {
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][day.getDay()]
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function startOfLocalMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function endOfLocalMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999)
}

function addLocalMonths(date: Date, offset: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + offset, 1)
}

function isSameLocalMonth(left: Date, right: Date): boolean {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
}

function defaultScheduleDateForMonth(month: Date): Date {
  const today = startOfLocalDay(new Date())
  return isSameLocalMonth(month, today) ? today : startOfLocalMonth(month)
}

function scheduleMonthDays(month: Date): Date[] {
  const firstDay = startOfLocalMonth(month)
  const totalDays = endOfLocalMonth(month).getDate()
  return Array.from({ length: totalDays }, (_, index) =>
    new Date(firstDay.getFullYear(), firstDay.getMonth(), index + 1)
  )
}

function childAvatarImage(child: Child | undefined): string {
  return child?.avatarUrl || (child?.gender === 'female' ? girlAvatar : boyAvatar)
}

function parentAvatarImage(user: User | undefined, members: FamilyMember[] | undefined): string {
  if (user?.avatarUrl) return user.avatarUrl
  return parentRelation(user, members) === 'father' ? fatherAvatar : motherAvatar
}

function parentRelation(user: User | undefined, members: FamilyMember[] | undefined): 'mother' | 'father' {
  if (user?.relation === 'father' || user?.relation === 'mother') return user.relation
  return members?.find((member) => member.userId === user?.id)?.relation ?? 'mother'
}

function parentAccountLabel(user: User | undefined, members: FamilyMember[] | undefined): '宝妈' | '宝爸' {
  return parentRelation(user, members) === 'father' ? '宝爸' : '宝妈'
}

function lessonEndTime(lesson: Lesson): number {
  return toTimestamp(lesson.scheduledEndDate ?? lesson.scheduledDate)
}

function LessonRow({ lesson, isNext }: { lesson: Lesson; isNext?: boolean }) {
  const classes = useClassStore((state) => state.classes)
  const children = useChildStore((state) => state.children)
  const reminderSettings = useReminderStore((state) => state.settings)
  const subscribedLessonIds = useReminderStore((state) => state.subscribedLessonIds)
  const subscribeLessonReminders = useReminderStore((state) => state.subscribeLessonReminders)
  const [subscribingLessonId, setSubscribingLessonId] = useState<string>()
  const cls = classes.find((item) => item.id === lesson.classId)
  const childIndex = cls ? children.findIndex((child) => child.id === cls.childId) : -1
  const child = childIndex >= 0 ? children[childIndex] : undefined
  const displayState = lessonScheduleDisplayState(lesson)
  const title = cls?.courseName ?? '课程'
  const isSubscribed = subscribedLessonIds.includes(lesson.id)
  const isBeforeStart = isClassSchedulable(cls) && isLessonActionable(lesson) && toTimestamp(lesson.scheduledDate) > Date.now()
  const subscribeLesson = async (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (isSubscribed) return
    if (!reminderSettings.enabled) {
      Taro.showToast({ title: '请先启用提醒', icon: 'none' })
      return
    }
    setSubscribingLessonId(lesson.id)
    try {
      const ok = await subscribeLessonReminders([lesson])
      if (ok) Taro.showToast({ title: '已订阅提醒', icon: 'none' })
    } finally {
      setSubscribingLessonId(undefined)
    }
  }
  return (
    <StickerCard className={`schedule-lesson-card schedule-lesson-card-${displayState} ${isNext ? 'schedule-lesson-card-next' : ''}`} style={childClassCardThemeStyle(child)} onClick={() => Taro.navigateTo({ url: `/pages/class-detail/index?classId=${lesson.classId}&lessonId=${lesson.id}` })}>
      {isNext && <Text className='schedule-next-badge'>下一节</Text>}
      <View className='schedule-card-top'>
        <View className='schedule-course-icon'>
          <Icon name={classIconName(cls?.icon)} size={24} />
        </View>
        <View className='schedule-card-main'>
          <Text className='schedule-card-title'>{title}</Text>
          <View className='schedule-card-time-row'>
            <Icon name='clock' size={14} className='schedule-time-icon' />
            <Text className='schedule-card-time'>{formatDate(lesson.scheduledDate)} · {formatTimeRange(lesson.scheduledDate, lesson.scheduledEndDate)}</Text>
          </View>
        </View>
        <Text className={`schedule-status-pill ${lessonStatusClassName(lesson, displayState)}`}>{lessonStatusText(lesson, displayState)}</Text>
      </View>
      {isBeforeStart && (
        <View className='lesson-reminder-row'>
          {child && (
            <View className='schedule-child-row'>
              <Image className='schedule-child-avatar' src={childAvatarImage(child)} mode='aspectFill' />
              <Text className='schedule-child-name'>{child.name}</Text>
            </View>
          )}
          <Text className={`lesson-reminder-status ${isSubscribed ? 'lesson-reminder-status-on' : ''}`}>
            {isSubscribed ? '已订阅提醒' : '未订阅提醒'}
          </Text>
          {!isSubscribed && (
            <Button className='lesson-card-reminder-button' loading={subscribingLessonId === lesson.id} onClick={subscribeLesson}>
              订阅提醒
            </Button>
          )}
        </View>
      )}
    </StickerCard>
  )
}

type LessonScheduleDisplayState = 'checked-in' | 'today-active' | 'today-ended' | 'upcoming'

function lessonScheduleDisplayState(lesson: Lesson): LessonScheduleDisplayState {
  if (isLessonCheckedIn(lesson)) return 'checked-in'
  if (!isLessonToday(lesson)) return 'upcoming'
  return lessonEndTime(lesson) >= Date.now() ? 'today-active' : 'today-ended'
}

function lessonStatusText(lesson: Lesson, displayState: LessonScheduleDisplayState): string {
  if (displayState === 'checked-in') return '已打卡'
  if (displayState === 'today-ended') return '今日已结束'
  if (displayState === 'today-active') return '今日课程'
  return lessonDisplayStatus(lesson)
}

function lessonStatusClassName(lesson: Lesson, displayState: LessonScheduleDisplayState): string {
  if (displayState === 'checked-in') return 'lesson-checked-in'
  if (displayState === 'today-ended') return 'lesson-today-ended'
  if (displayState === 'today-active') return 'lesson-today-active'
  return `lesson-${lesson.status}`
}

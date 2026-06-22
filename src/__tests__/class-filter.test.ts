import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TrainingClass } from '@/models'
import { useClassStore } from '@/store/class-store'

vi.mock('@tarojs/taro', () => ({
  default: {
    getStorageSync: vi.fn(),
    setStorageSync: vi.fn(),
    removeStorageSync: vi.fn(),
    request: vi.fn()
  }
}))

const makeClass = (id: string, childId: string, courseName: string): TrainingClass => ({
  id,
  childId,
  familyId: 'family',
  institutionName: '机构',
  className: '班级',
  courseName,
  totalHours: 20,
  usedHours: 0,
  remainingHours: 20,
  totalFee: 3000,
  startTime: new Date().toISOString(),
  recurringRule: { type: 'weekly', daysOfWeek: [1], timeSlots: [], weekOfMonth: 1 },
  status: 'active',
  createdAt: new Date().toISOString()
})

describe('class store filters', () => {
  beforeEach(() => {
    useClassStore.setState({ classes: [makeClass('a', 'child-a', '美术'), makeClass('b', 'child-b', '钢琴')], selectedChildId: undefined, selectedCourse: undefined })
  })

  it('filters by child before course and clears course when child changes', () => {
    useClassStore.getState().setCourseFilter('美术')
    expect(useClassStore.getState().filteredClasses()).toHaveLength(1)
    useClassStore.getState().setChildFilter('child-b')
    expect(useClassStore.getState().selectedCourse).toBeUndefined()
    expect(useClassStore.getState().filteredClasses().map((item) => item.id)).toEqual(['b'])
    expect(useClassStore.getState().uniqueCourses()).toEqual(['钢琴'])
  })
})

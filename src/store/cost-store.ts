import { create } from 'zustand'
import type { ClassCostBreakdown, MonthlyCostStatistics } from '@/models'
import { costService } from '@/services/cost-service'

interface CostState {
  statistics?: MonthlyCostStatistics
  breakdown: ClassCostBreakdown[]
  remainingValue: number
  isLoading: boolean
  error?: string
  loadExpenseView: (year: number, month: number, childId?: string) => Promise<void>
}

export const useCostStore = create<CostState>((set) => ({
  breakdown: [],
  remainingValue: 0,
  isLoading: false,

  async loadExpenseView(year, month, childId) {
    set({ isLoading: true, error: undefined })
    try {
      const [statistics, breakdown, remainingValue] = await Promise.all([
        costService.getMonthlyStatistics({ year, month, childId }),
        costService.getCostBreakdown({ year, month, childId }),
        costService.getTotalRemainingValue()
      ])
      set({ statistics, breakdown, remainingValue, isLoading: false })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载费用统计失败', isLoading: false })
    }
  }
}))

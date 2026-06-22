import { apiClient } from './api-client'
import type { ClassCostBreakdown, CostTrendPoint, MonthlyCostStatistics } from '@/models'

export const costService = {
  getMonthlyStatistics(query: { year: number; month: number; childId?: string; classId?: string }): Promise<MonthlyCostStatistics> {
    return apiClient.get('/api/cost/statistics', query)
  },

  getCostBreakdown(query: { year: number; month: number; childId?: string }): Promise<ClassCostBreakdown[]> {
    return apiClient.get('/api/cost/breakdown', query)
  },

  getCostTrend(query: { months?: number; childId?: string }): Promise<CostTrendPoint[]> {
    return apiClient.get('/api/cost/trend', query)
  },

  getTotalRemainingValue(): Promise<number> {
    return apiClient.get('/api/cost/remaining-value')
  },

  exportCostAsCsv(query: { startDate: string; endDate: string }): Promise<string> {
    return apiClient.getText('/api/cost/export.csv', query)
  }
}

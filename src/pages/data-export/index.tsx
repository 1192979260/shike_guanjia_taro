import { useMemo, useState } from 'react'
import Taro from '@tarojs/taro'
import { Button, Picker, Text, View } from '@tarojs/components'
import { ErrorView, FieldLabel, Icon, PageShell, StickerCard } from '@/components'
import { costService } from '@/services/cost-service'
import { exportCsvFile } from '@/utils/export'
import { todayInputValue } from '@/utils/date'
import './index.scss'

const monthStart = (): string => {
  const now = new Date()
  return `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}-01`
}

export default function DataExportPage() {
  const [startDate, setStartDate] = useState(monthStart())
  const [endDate, setEndDate] = useState(todayInputValue())
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState<string>()

  const filename = useMemo(() => `课时管家-费用导出-${startDate}-至-${endDate}.csv`, [endDate, startDate])

  const submit = async () => {
    if (startDate > endDate) {
      setError('开始日期不能晚于结束日期')
      Taro.showToast({ title: '请选择正确的日期范围', icon: 'none' })
      return
    }

    setIsExporting(true)
    setError(undefined)
    try {
      const csv = await costService.exportCostAsCsv({
        startDate: `${startDate}T00:00:00.000`,
        endDate: `${endDate}T23:59:59.999`
      })
      await exportCsvFile(filename, csv)
      Taro.showToast({ title: '导出成功', icon: 'none' })
    } catch (err) {
      const message = err instanceof Error ? err.message : '导出失败'
      setError(message)
      Taro.showToast({ title: message, icon: 'none' })
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <PageShell title='数据导出' subtitle='导出费用明细 CSV' customNavbar>
      <ErrorView text={error} />
      <StickerCard className='export-card'>
        <View className='export-hero'>
          <View className='export-hero-icon'>
            <Icon name='download' size={22} />
          </View>
          <View>
            <Text className='export-title'>费用明细导出</Text>
            <Text className='export-copy'>会导出所选时间范围内的孩子、班级、课程、课次状态与费用金额。</Text>
          </View>
        </View>
        <FieldLabel label='开始日期' />
        <Picker mode='date' value={startDate} onChange={(event) => setStartDate(event.detail.value)}>
          <View className='export-picker'>{startDate}</View>
        </Picker>
        <FieldLabel label='结束日期' />
        <Picker mode='date' value={endDate} onChange={(event) => setEndDate(event.detail.value)}>
          <View className='export-picker'>{endDate}</View>
        </Picker>
        <Text className='export-note'>微信小程序环境会直接生成并打开 CSV 文件；其他环境会复制 CSV 内容到剪贴板。</Text>
        <Button className='export-button' loading={isExporting} onClick={submit}>导出 CSV</Button>
      </StickerCard>
    </PageShell>
  )
}

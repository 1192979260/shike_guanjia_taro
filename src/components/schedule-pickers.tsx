import { useEffect, useMemo, useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { Input, Text, View, type CommonEventFunction } from '@tarojs/components'
import { Icon } from './icon'

/** Minimal touch-event shape compatible with Taro's BaseEventOrig so the dial
 *  handlers can be bound to onTouchStart/onTouchMove without `any`. */
type TaroEvent = {
  touches?: Array<{ clientX: number; clientY: number }>
  changedTouches?: Array<{ clientX: number; clientY: number }>
  detail?: Record<string, unknown>
}

const dateWeekdayLabels = ['日', '一', '二', '三', '四', '五', '六']
const dateTitleWeekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const minuteChoices = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]
const timeDialSize = 240
const timeDialCenter = timeDialSize / 2
const outerHourValues = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
const innerHourValues = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0]
const outerHourRadius = 100
const innerHourRadius = 65
const minuteDialRadius = 100
const dialHandGap = 24

const pad = (value: number) => `${value}`.padStart(2, '0')
const inputDate = (value: Date | string) => {
  const date = typeof value === 'string' ? new Date(value) : value
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
const parseInputDate = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return undefined
  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return undefined
  return date
}
const inputDateText = (value: string) => {
  const date = parseInputDate(value)
  if (!date) return ''
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}`
}
const parseDateText = (value: string) => {
  const match = /^\s*(\d{4})[/-](\d{1,2})[/-](\d{1,2})\s*$/.exec(value) ?? /^\s*(\d{4})年(\d{1,2})月(\d{1,2})日?\s*$/.exec(value)
  if (!match) return undefined
  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return undefined
  return date
}
const startOfDate = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate())
const datePickerMinDate = () => {
  const now = startOfDate(new Date())
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 365)
}
const datePickerMaxDate = () => {
  const now = startOfDate(new Date())
  return new Date(now.getFullYear() + 3, now.getMonth(), now.getDate())
}
const isSameDate = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const isDateSelectable = (date: Date) => date >= datePickerMinDate() && date <= datePickerMaxDate()
const isYearSelectable = (year: number) => year >= datePickerMinDate().getFullYear() && year <= datePickerMaxDate().getFullYear()
const datePickerTitle = (value: string) => {
  const date = parseInputDate(value)
  if (!date) return ''
  return `${dateTitleWeekdays[date.getDay()]}，${date.getMonth() + 1}月${date.getDate()}日`
}
const monthTitle = (date: Date) => `${date.getFullYear()}年${date.getMonth() + 1}月`
const calendarDays = (monthDate: Date) => {
  const year = monthDate.getFullYear()
  const month = monthDate.getMonth()
  const firstDay = new Date(year, month, 1)
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const slots: Array<Date | undefined> = Array(firstDay.getDay()).fill(undefined)
  for (let day = 1; day <= daysInMonth; day += 1) {
    slots.push(new Date(year, month, day))
  }
  return slots
}
const dialAngleFromIndex = (index: number) => index * 30 - 90
const dialPoint = (index: number, radius: number) => {
  const angle = dialAngleFromIndex(index) * Math.PI / 180
  return {
    left: timeDialCenter + Math.cos(angle) * radius,
    top: timeDialCenter + Math.sin(angle) * radius
  }
}
const hourDialNodes = [
  ...outerHourValues.map((value) => ({ value, index: value % 12, radius: outerHourRadius, ...dialPoint(value % 12, outerHourRadius) })),
  ...innerHourValues.map((value) => ({ value, index: value % 12, radius: innerHourRadius, ...dialPoint(value % 12, innerHourRadius) }))
]
const minuteDialNodes = minuteChoices.map((value, index) => ({ value, index, radius: minuteDialRadius, ...dialPoint(index, minuteDialRadius) }))

export function DatePickerModal({
  open,
  value,
  onChange,
  onClose
}: {
  open: boolean
  value: string
  onChange: (value: string) => void
  onClose: () => void
}) {
  const [mode, setMode] = useState<'calendar' | 'year' | 'input'>('calendar')
  const [draftDate, setDraftDate] = useState(value)
  const [visibleMonth, setVisibleMonth] = useState(() => startOfDate(new Date()))
  const [dateInput, setDateInput] = useState('')
  const [dateInputError, setDateInputError] = useState('')
  const selectedDraftDate = useMemo(() => parseInputDate(draftDate) ?? startOfDate(new Date()), [draftDate])
  const datePickerDays = useMemo(() => calendarDays(visibleMonth), [visibleMonth])
  const datePickerYears = useMemo(() => {
    const selectedYear = selectedDraftDate.getFullYear()
    return Array.from({ length: 18 }, (_, index) => selectedYear - 7 + index)
  }, [selectedDraftDate])

  useEffect(() => {
    if (!open) return
    const current = parseInputDate(value) ?? startOfDate(new Date())
    setDraftDate(inputDate(current))
    setVisibleMonth(new Date(current.getFullYear(), current.getMonth(), 1))
    setDateInput(inputDateText(inputDate(current)))
    setDateInputError('')
    setMode('calendar')
  }, [open, value])

  if (!open) return null

  const close = () => {
    setMode('calendar')
    setDateInputError('')
    onClose()
  }

  const selectDate = (date: Date) => {
    if (!isDateSelectable(date)) return
    setDraftDate(inputDate(date))
    setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1))
  }

  const selectDateYear = (year: number) => {
    if (!isYearSelectable(year)) return
    const nextMonth = new Date(year, visibleMonth.getMonth(), 1)
    const selectedDay = Math.min(selectedDraftDate.getDate(), new Date(year, visibleMonth.getMonth() + 1, 0).getDate())
    const nextDate = new Date(year, visibleMonth.getMonth(), selectedDay)
    setVisibleMonth(nextMonth)
    if (isDateSelectable(nextDate)) setDraftDate(inputDate(nextDate))
    setMode('calendar')
  }

  const confirm = () => {
    if (mode === 'input') {
      const parsed = parseDateText(dateInput)
      if (!parsed || !isDateSelectable(parsed)) {
        setDateInputError('日期格式不正确')
        return
      }
      onChange(inputDate(parsed))
      close()
      return
    }
    onChange(draftDate)
    close()
  }

  return (
    <View className='date-picker-mask' onClick={close}>
      <View className={`date-picker-dialog date-picker-dialog-${mode}`} onClick={(event) => event.stopPropagation()}>
        <View className='date-picker-header'>
          <Text className='date-picker-label'>选择日期</Text>
          <View className='date-picker-title-row'>
            <Text className='date-picker-title'>{datePickerTitle(draftDate)}</Text>
            <View className='date-picker-edit-button' onClick={mode === 'input' ? () => setMode('calendar') : () => {
              setDateInput(inputDateText(draftDate))
              setDateInputError('')
              setMode('input')
            }}>
              <Icon name={mode === 'input' ? 'calendar-days' : 'pencil'} size={24} />
            </View>
          </View>
        </View>
        {mode === 'input' ? (
          <View className='date-picker-input-panel'>
            <View className={`date-input-field ${dateInputError ? 'date-input-field-error' : ''}`}>
              <Text className='date-input-label'>输入日期</Text>
              <Input
                value={dateInput}
                type='text'
                placeholder='YYYY/MM/DD'
                onInput={(event) => {
                  setDateInput(event.detail.value)
                  if (dateInputError) setDateInputError('')
                }}
              />
            </View>
            {dateInputError && <Text className='date-input-error'>{dateInputError}</Text>}
          </View>
        ) : (
          <>
            <View className='date-picker-subheader'>
              <View className='date-picker-month-button' onClick={() => setMode(mode === 'year' ? 'calendar' : 'year')}>
                <Text>{monthTitle(visibleMonth)}</Text>
                <Icon name={mode === 'year' ? 'chevron-up' : 'chevron-down'} size={18} />
              </View>
              {mode === 'calendar' && (
                <View className='date-picker-month-actions'>
                  <View className='date-picker-nav-button' onClick={() => setVisibleMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}>
                    <Icon name='chevron-left' size={24} />
                  </View>
                  <View className='date-picker-nav-button' onClick={() => setVisibleMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}>
                    <Icon name='chevron-right' size={24} />
                  </View>
                </View>
              )}
            </View>
            {mode === 'year' ? (
              <View className='date-picker-year-grid'>
                {datePickerYears.map((year) => (
                  <View
                    key={year}
                    className={`date-picker-year ${selectedDraftDate.getFullYear() === year ? 'date-picker-year-active' : ''} ${!isYearSelectable(year) ? 'date-picker-year-disabled' : ''}`}
                    onClick={() => selectDateYear(year)}
                  >
                    <Text>{year}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <View className='date-picker-calendar'>
                <View className='date-picker-weekdays'>
                  {dateWeekdayLabels.map((day, index) => <Text key={`${day}-${index}`}>{day}</Text>)}
                </View>
                <View className='date-picker-day-grid'>
                  {datePickerDays.map((date, index) => {
                    if (!date) return <View key={`empty-${index}`} className='date-picker-day date-picker-day-empty' />
                    const selected = isSameDate(date, selectedDraftDate)
                    const today = isSameDate(date, startOfDate(new Date()))
                    const disabled = !isDateSelectable(date)
                    return (
                      <View
                        key={inputDate(date)}
                        className={`date-picker-day ${selected ? 'date-picker-day-active' : ''} ${today && !selected ? 'date-picker-day-highlighted' : ''} ${disabled ? 'date-picker-day-disabled' : ''}`}
                        onClick={() => selectDate(date)}
                      >
                        <Text>{date.getDate()}</Text>
                      </View>
                    )
                  })}
                </View>
              </View>
            )}
          </>
        )}
        <View className='date-picker-footer'>
          <Text className='date-picker-action' onClick={close}>取消</Text>
          <Text className='date-picker-action date-picker-action-primary' onClick={confirm}>确定</Text>
        </View>
      </View>
    </View>
  )
}

export function TimePickerModal({
  open,
  hour,
  minute,
  onConfirm,
  onClose
}: {
  open: boolean
  hour: number
  minute: number
  onConfirm: (hour: number, minute: number) => void
  onClose: () => void
}) {
  const [stage, setStage] = useState<'hour' | 'minute'>('hour')
  const [draftHour, setDraftHour] = useState(hour)
  const [draftMinute, setDraftMinute] = useState(minute)
  const dialRectRef = useRef<{ left: number; top: number; width: number; height: number }>()
  const draggingDialRef = useRef(false)
  const dialNodes = useMemo(() => (stage === 'hour' ? hourDialNodes : minuteDialNodes), [stage])
  const activeDialPosition = useMemo(
    () => dialNodes.find((node) => node.value === (stage === 'hour' ? draftHour : draftMinute)),
    [dialNodes, draftHour, draftMinute, stage]
  )
  const activeDialHandStyle = useMemo(() => {
    if (!activeDialPosition) return undefined
    const offsetX = activeDialPosition.left - timeDialCenter
    const offsetY = activeDialPosition.top - timeDialCenter
    const length = Math.max(0, Math.sqrt(offsetX ** 2 + offsetY ** 2) - dialHandGap)
    return {
      left: '50%',
      top: 'calc(50% - 2px)',
      width: `${length / timeDialSize * 100}%`,
      transformOrigin: '0 50%',
      transform: `rotate(${Math.atan2(offsetY, offsetX) * 180 / Math.PI}deg)`
    }
  }, [activeDialPosition])

  useEffect(() => {
    if (!open) {
      dialRectRef.current = undefined
      return
    }
    setDraftHour(hour)
    setDraftMinute(minute)
    setStage('hour')
  }, [hour, minute, open])

  useEffect(() => {
    if (!open) return
    Taro.nextTick(() => {
      const query = Taro.createSelectorQuery()
      query.select('.time-picker-dial').boundingClientRect((rect) => {
        if (!rect || Array.isArray(rect)) return
        dialRectRef.current = {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height
        }
      }).exec()
    })
  }, [open, stage])

  if (!open) return null

  const close = () => {
    setStage('hour')
    onClose()
  }

  const updateDialValueFromTouch = (clientX: number, clientY: number) => {
    const rect = dialRectRef.current
    if (!rect) return
    const relativeX = (clientX - rect.left) * timeDialSize / rect.width
    const relativeY = (clientY - rect.top) * timeDialSize / rect.height
    const nextNode = dialNodes.reduce((closest, node) => {
      const currentDistance = (node.left - relativeX) ** 2 + (node.top - relativeY) ** 2
      if (!closest) return { node, distance: currentDistance }
      return currentDistance < closest.distance ? { node, distance: currentDistance } : closest
    }, null as null | { node: (typeof dialNodes)[number]; distance: number })
    if (!nextNode) return
    if (stage === 'hour') setDraftHour(nextNode.node.value)
    else setDraftMinute(nextNode.node.value)
  }

  const handleDialTouchStart = (event: TaroEvent) => {
    draggingDialRef.current = true
    const touch = event.touches?.[0]
    if (!touch) return
    updateDialValueFromTouch(touch.clientX, touch.clientY)
  }

  const handleDialTouchMove = (event: TaroEvent) => {
    if (!draggingDialRef.current) return
    const touch = event.touches?.[0]
    if (!touch) return
    updateDialValueFromTouch(touch.clientX, touch.clientY)
  }

  const handleDialTouchEnd = () => {
    draggingDialRef.current = false
    if (stage === 'hour') setStage('minute')
  }

  return (
    <View className='time-picker-mask' onClick={close}>
      <View className='time-picker-dialog' onClick={(event) => event.stopPropagation()}>
        <Text className='time-picker-label'>选择时间</Text>
        <View className='time-picker-display-row'>
          <View className={`time-display-block ${stage === 'hour' ? 'time-display-block-active' : ''}`} onClick={() => setStage('hour')}>
            <Text>{pad(draftHour)}</Text>
          </View>
          <Text className='time-display-separator'>:</Text>
          <View className={`time-display-block ${stage === 'minute' ? 'time-display-block-active' : ''}`} onClick={() => setStage('minute')}>
            <Text>{pad(draftMinute)}</Text>
          </View>
        </View>
        <View
          className='time-picker-dial'
          onTouchStart={handleDialTouchStart as CommonEventFunction}
          onTouchMove={handleDialTouchMove as CommonEventFunction}
          onTouchEnd={handleDialTouchEnd as CommonEventFunction}
          onTouchCancel={handleDialTouchEnd as CommonEventFunction}
        >
          {stage === 'hour' && <View className='time-picker-inner-ring' />}
          {activeDialHandStyle && <View className='time-picker-hand' style={activeDialHandStyle} />}
          <View className='time-picker-dial-center' />
          {dialNodes.map(({ value, left, top }) => (
            <View
              key={`${stage}-${value}`}
              className={`time-picker-node ${stage === 'hour' && (value === 0 || value >= 13) ? 'time-picker-node-inner' : ''} ${(stage === 'hour' ? draftHour === value : draftMinute === value) ? 'time-picker-node-active' : ''}`}
              style={{ left: `${left / timeDialSize * 100}%`, top: `${top / timeDialSize * 100}%` }}
              onClick={() => {
                if (stage === 'hour') {
                  setDraftHour(value as number)
                  setStage('minute')
                } else {
                  setDraftMinute(value as number)
                }
              }}
            >
              <Text>{stage === 'hour' ? value === 0 ? '00' : `${value}` : pad(value)}</Text>
            </View>
          ))}
        </View>
        <View className='time-picker-footer'>
          <View className='time-picker-keyboard'>
            <Icon name='keyboard' size={18} />
          </View>
          <View className='time-picker-actions'>
            <Text className='time-picker-action' onClick={close}>取消</Text>
            <Text className='time-picker-action time-picker-action-primary' onClick={() => {
              onConfirm(draftHour, draftMinute)
              close()
            }}>确定</Text>
          </View>
        </View>
      </View>
    </View>
  )
}

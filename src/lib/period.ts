export type PeriodKey = 'today' | '7d' | '30d' | 'month' | 'custom'

export const PERIOD_LABEL: Record<PeriodKey, string> = {
  today: 'Hoje',
  '7d': '7 dias',
  '30d': '30 dias',
  month: 'Este mês',
  custom: 'Personalizado',
}

export function toDateInputValue(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10)
}

export function rangeForPeriod(
  key: PeriodKey,
  customFrom: string,
  customTo: string,
): { from: number; to: number } {
  const now = new Date()
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)

  if (key === 'today') return { from: startOfToday.getTime(), to: now.getTime() }
  if (key === '7d') {
    const from = new Date(startOfToday)
    from.setDate(from.getDate() - 6)
    return { from: from.getTime(), to: now.getTime() }
  }
  if (key === '30d') {
    const from = new Date(startOfToday)
    from.setDate(from.getDate() - 29)
    return { from: from.getTime(), to: now.getTime() }
  }
  if (key === 'month') {
    const from = new Date(now.getFullYear(), now.getMonth(), 1)
    return { from: from.getTime(), to: now.getTime() }
  }
  // custom
  const from = customFrom ? new Date(`${customFrom}T00:00:00`).getTime() : startOfToday.getTime()
  const to = customTo ? new Date(`${customTo}T23:59:59`).getTime() : now.getTime()
  return { from, to }
}

export const PERIOD_KEYS: PeriodKey[] = ['today', '7d', '30d', 'month', 'custom']

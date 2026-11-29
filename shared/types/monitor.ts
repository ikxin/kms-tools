export interface MonitorCounts {
  total: number
  success: number
}

export interface MonitorInfo extends MonitorCounts {
  id: number
  host: string
  delay: number | null
  fail: number
}

export interface MonitorServerHistory extends MonitorInfo {
  days: Record<number, MonitorCounts>
}

export interface MonitorHistory {
  firstCheckedAt: number | null
  servers: MonitorServerHistory[]
}

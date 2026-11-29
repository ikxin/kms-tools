import { getMonitorHistory } from '../../utils/monitor'

export default defineEventHandler(async event => {
  const body = await readBody<{ boundaries?: unknown } | null>(event)
  return getMonitorHistory(body?.boundaries)
})

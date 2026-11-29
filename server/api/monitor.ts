import { getMonitorHistory } from '../utils/monitor'

export default defineEventHandler(async event => {
  const query = getQuery(event)
  const { start, end } =
    query.start === undefined && query.end === undefined
      ? getMonitorRange()
      : { start: Number(query.start), end: Number(query.end) }

  const history = await getMonitorHistory([start, end])
  return history.servers.map(({ days, ...summary }) => summary)
})

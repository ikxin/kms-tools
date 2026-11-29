import { sql } from 'drizzle-orm'
import { getD1Database } from './database'

interface MonitorRow extends MonitorCounts {
  id: number
  host: string
  port: number
  delay: number | null
  firstCheckedAt: number | null
  days: string
}

export async function getMonitorHistory(
  boundaries: unknown
): Promise<MonitorHistory> {
  if (
    !Array.isArray(boundaries) ||
    boundaries.length < 2 ||
    boundaries.length > 367 ||
    !boundaries.every(
      (value, index) =>
        Number.isSafeInteger(value) &&
        (index === 0 || value > boundaries[index - 1])
    ) ||
    boundaries[boundaries.length - 1] - boundaries[0] > 367 * 86_400_000
  ) {
    throw createError({ statusCode: 400, message: '监控日期范围无效' })
  }

  // 每对相邻边界定义一个左闭右开的区间，首尾两个边界也可直接用于整段摘要。
  const rows = await getD1Database().all<MonitorRow>(sql`
    WITH periods AS (
      SELECT value AS start_ms, lead(value) OVER (ORDER BY key) AS end_ms
      FROM json_each(${JSON.stringify(boundaries)})
    ), counts AS (
      SELECT s.id AS server_id, p.start_ms, count(*) AS total,
             sum(r.status) AS success,
             sum(r.delay) FILTER (WHERE r.status = 1) AS success_delay
      FROM servers s CROSS JOIN periods p
      JOIN monitor_records r ON r.server_id = s.id
        AND r.checked_at >= p.start_ms AND r.checked_at < p.end_ms
      WHERE s.enabled = 1 AND p.end_ms IS NOT NULL
      GROUP BY s.id, p.start_ms
    )
    SELECT s.id, s.host, s.port,
           (SELECT min(r.checked_at) FROM monitor_records r WHERE r.server_id = s.id) AS firstCheckedAt,
           coalesce(sum(c.total), 0) AS total, coalesce(sum(c.success), 0) AS success,
           round(sum(c.success_delay) / sum(c.success), 2) AS delay,
           json_group_object(c.start_ms, json_object('total', c.total, 'success', c.success))
             FILTER (WHERE c.start_ms IS NOT NULL) AS days
    FROM servers s LEFT JOIN counts c ON c.server_id = s.id
    WHERE s.enabled = 1
    GROUP BY s.id
    ORDER BY 1.0 * sum(c.success) / sum(c.total) DESC, delay ASC, s.id
  `)

  let firstCheckedAt: number | null = null
  const servers = rows.map(row => {
    if (
      row.firstCheckedAt !== null &&
      (firstCheckedAt === null || row.firstCheckedAt < firstCheckedAt)
    ) {
      firstCheckedAt = row.firstCheckedAt
    }
    return {
      id: row.id,
      host: row.port === 1688 ? row.host : `${row.host}:${row.port}`,
      total: row.total,
      success: row.success,
      fail: row.total - row.success,
      delay: row.delay,
      days: JSON.parse(row.days) as Record<number, MonitorCounts>
    }
  })
  return { firstCheckedAt, servers }
}

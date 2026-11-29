import { eq } from 'drizzle-orm'
import { monitorRecords, servers } from '../database/schema'
import { getD1Database, type KmsDatabase } from '../utils/database'

const runD1Monitor = async (database: KmsDatabase) => {
  const monitoredServers = await database
    .select()
    .from(servers)
    .where(eq(servers.enabled, true))

  for (const server of monitoredServers) {
    const checkedAt = new Date()
    const { status, delay } = await runVlmcs({
      host: server.host,
      port: server.port
    })
    await database.insert(monitorRecords).values({
      serverId: server.id,
      status,
      delay,
      checkedAt
    })
  }
}

export default defineTask({
  meta: {
    name: 'monitor',
    description: 'Run KMS server monitoring.'
  },
  async run() {
    await runD1Monitor(getD1Database())

    return { result: 'Done' }
  }
})

<script lang="ts" setup>
import {
  getMonitorDate,
  getMonitorDayBoundaries,
  getMonitorRange
} from '#shared/utils/monitor'

definePageMeta({ title: 'pages.monitor.title' })

const { t, n, locale } = useI18n()
const period = ref<number | 'recent'>('recent')
const timeZoneCookie = useCookie<string>('monitor-timezone', {
  sameSite: 'lax',
  maxAge: 365 * 24 * 60 * 60
})
const clock = useState('monitor-clock', () => ({
  timestamp: Date.now(),
  timeZone: import.meta.server
    ? resolveMonitorTimeZone(
        timeZoneCookie.value,
        useRequestEvent()?.context.cf?.timezone
      )
    : Intl.DateTimeFormat().resolvedOptions().timeZone
}))
// 首次水合沿用服务器的日期和时区，站内导航直接使用浏览器当前时间。
if (import.meta.client && !useNuxtApp().isHydrating) {
  clock.value = {
    timestamp: Date.now(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
  }
}
const today = new Date(clock.value.timestamp)
const timeZone = ref(clock.value.timeZone)
onNuxtReady(() => {
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  timeZone.value = browserZone
  timeZoneCookie.value = browserZone
})
const requestFetch = useRequestFetch()
const {
  data: history,
  status,
  refresh
} = await useAsyncData(
  'monitor-history',
  async (_, { signal }) => {
    const zone = timeZone.value
    const selectedPeriod = period.value
    const recent = getMonitorRange(undefined, today, zone)
    const range =
      selectedPeriod === 'recent'
        ? recent
        : getMonitorRange(selectedPeriod, today, zone)
    const boundaries = getMonitorDayBoundaries(range.start, range.end, zone)
    const elapsed = boundaries.filter(boundary => boundary <= recent.end)
    const result = await requestFetch<MonitorHistory>('/api/monitor/history', {
      method: 'POST',
      body: { boundaries: elapsed },
      signal
    })
    return {
      ...result,
      boundaries,
      timeZone: zone,
      period: selectedPeriod,
      latestDayIndex: elapsed.length - 2
    }
  },
  { watch: [period, timeZone] }
)

const years = computed(() => {
  const view = history.value
  if (view?.firstCheckedAt == null) return []
  const currentYear = getMonitorDate(today, view.timeZone).year()
  const firstYear = getMonitorDate(view.firstCheckedAt, view.timeZone).year()
  return Array.from(
    { length: currentYear - firstYear + 1 },
    (_, i) => currentYear - i
  )
})
const calendar = computed(() => {
  const view = history.value
  return (
    view && getMonitorCalendar(view.boundaries, locale.value, view.timeZone)
  )
})
const percent = (value: number) => n(value, { style: 'percent' })
const legend = computed(() => [
  { color: monitorColors.empty, label: t('pages.monitor.no-checks') },
  { color: monitorColors.failed, label: percent(0) },
  { color: monitorColors.low, label: `>${percent(0)} – <${percent(0.9)}` },
  { color: monitorColors.medium, label: `${percent(0.9)} – <${percent(0.99)}` },
  { color: monitorColors.high, label: `${percent(0.99)} – <${percent(1)}` },
  { color: monitorColors.full, label: percent(1) }
])
</script>

<template>
  <div class="flex w-full min-w-0 flex-col gap-4">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-xl font-semibold text-(--color-text-1)">
        {{ t('pages.monitor.title') }}
      </h1>
      <ASelect
        v-model="period"
        class="w-44! max-w-full"
        :aria-label="t('pages.monitor.period')"
      >
        <AOption value="recent">{{ t('pages.monitor.recent-year') }}</AOption>
        <AOption v-for="year in years" :key="year" :value="year">
          {{ n(year, { useGrouping: false }) }}
        </AOption>
      </ASelect>
    </header>
    <div
      v-if="
        (status === 'idle' || status === 'pending') &&
        history?.period !== period
      "
      class="py-12 text-center"
      role="status"
    >
      <ASpin :tip="t('pages.monitor.loading')" />
    </div>
    <AAlert v-else-if="status === 'error'" type="error">
      {{ t('pages.monitor.load-error') }}
      <template #action>
        <AButton size="small" @click="refresh()">
          {{ t('pages.monitor.retry') }}
        </AButton>
      </template>
    </AAlert>
    <template v-else-if="history?.servers.length && calendar">
      <div
        class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-(--color-text-2)"
      >
        <span>{{ t('pages.monitor.success-rate') }}</span>
        <span
          v-for="item in legend"
          :key="item.color"
          class="inline-flex items-center gap-1.5"
        >
          <span
            aria-hidden="true"
            class="size-3 rounded-[3px]"
            :class="item.color"
          />
          <bdi>{{ item.label }}</bdi>
        </span>
      </div>
      <MonitorCalendar
        v-for="server in history.servers"
        :key="server.id"
        :server="server"
        :calendar="calendar"
        :latest-day-index="history.latestDayIndex"
      />
    </template>
    <AEmpty v-else :description="t('pages.monitor.no-servers')" class="py-12" />
  </div>
</template>

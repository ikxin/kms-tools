<script setup lang="ts">
const { server, calendar, latestDayIndex } = defineProps<{
  server: MonitorServerHistory
  calendar: ReturnType<typeof getMonitorCalendar>
  latestDayIndex: number
}>()

const { t, n, locale, localeProperties } = useI18n()
const scroller = useTemplateRef<HTMLDivElement>('scroller')
const tabStop = ref(latestDayIndex)
const tooltipIndex = ref<number | null>(null)
const rate = computed(() => getSuccessRate(server))
const percent = computed(
  () =>
    new Intl.NumberFormat(locale.value, {
      style: 'percent',
      maximumFractionDigits: 2
    })
)
const days = computed(() => {
  const noChecks = t('pages.monitor.no-checks')
  const number = new Intl.NumberFormat(locale.value)
  return calendar.days.map(day => {
    const counts = server.days[day.start]
    const detail = counts?.total
      ? t('pages.monitor.day-summary', {
          success: number.format(counts.success),
          fail: number.format(counts.total - counts.success),
          rate: percent.value.format(counts.success / counts.total)
        })
      : noChecks
    return { ...day, detail, color: getMonitorDayColor(counts) }
  })
})

function focusDay(index: number) {
  tabStop.value = index
  tooltipIndex.value = index
}

function hideTooltip(index: number) {
  if (tooltipIndex.value === index) tooltipIndex.value = null
}

function showLatest() {
  tabStop.value = latestDayIndex
  tooltipIndex.value = null
  const el = scroller.value
  if (!el || el.scrollWidth <= el.clientWidth) return
  const cell = el.querySelector<HTMLButtonElement>(
    `[data-day="${latestDayIndex}"]`
  )
  if (!cell) return

  const day = cell.getBoundingClientRect()
  const viewport = el.getBoundingClientRect()
  el.scrollLeft += day.left - viewport.left + (day.width - viewport.width) / 2
}

onMounted(showLatest)
watch(() => calendar, showLatest, { flush: 'post' })

function moveFocus(event: KeyboardEvent, index: number) {
  if (event.key === 'Escape') {
    tooltipIndex.value = null
    return
  }
  const nextWeek = localeProperties.value.dir === 'rtl' ? -7 : 7
  const targets: Record<string, number> = {
    ArrowDown: index + 1,
    ArrowUp: index - 1,
    ArrowRight: index + nextWeek,
    ArrowLeft: index - nextWeek,
    Home: 0,
    End: days.value.length - 1
  }
  const target = targets[event.key]
  if (target === undefined) return
  event.preventDefault()
  scroller.value
    ?.querySelector<HTMLButtonElement>(`[data-day="${target}"]`)
    ?.focus()
}
</script>

<template>
  <ACard class="min-w-0">
    <header class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2
        class="min-w-0 text-base font-semibold break-all text-(--color-text-1)"
      >
        <bdi>{{ server.host }}</bdi>
      </h2>
      <div class="flex flex-wrap gap-2">
        <ATag bordered :color="getRateColor(rate)">
          {{ t('pages.monitor.success-rate') }}
          {{ rate === null ? '—' : percent.format(rate) }}
        </ATag>
        <ATag bordered :color="getDelayColor(server.delay)">
          {{ t('pages.monitor.average-delay') }}
          <bdi class="ms-1">
            {{
              server.delay === null
                ? '—'
                : `${n(server.delay, { maximumFractionDigits: 2 })} ms`
            }}
          </bdi>
        </ATag>
      </div>
    </header>
    <div
      ref="scroller"
      class="mt-4 overflow-x-auto pb-1 [--cell:0.875rem] lg:[--cell:1rem]"
    >
      <div class="mx-auto flex w-max gap-2 py-1 text-xs text-(--color-text-3)">
        <div
          aria-hidden="true"
          class="sticky start-0 z-1 grid auto-rows-(--cell) gap-[3px] bg-(--color-bg-2) pe-1 pt-6 text-end"
        >
          <span
            v-for="(weekday, i) in calendar.weekdays"
            :key="i"
            class="flex items-center justify-end"
          >
            {{ i % 2 === 1 ? weekday : '' }}
          </span>
        </div>
        <div class="pe-2">
          <div
            aria-hidden="true"
            class="mb-1 grid h-5 auto-cols-(--cell) grid-flow-col items-end gap-[3px]"
          >
            <span
              v-for="month in calendar.months"
              :key="month.column"
              class="whitespace-nowrap"
              :style="{ gridColumn: month.column }"
            >
              {{ month.label }}
            </span>
          </div>
          <div
            role="group"
            :aria-label="server.host"
            class="grid auto-cols-(--cell) grid-flow-col grid-rows-7 gap-[3px]"
          >
            <span
              v-for="i in calendar.offset"
              :key="`pad-${i}`"
              aria-hidden="true"
            />
            <button
              v-for="(day, index) in days"
              :key="day.start"
              type="button"
              :data-day="index"
              :aria-label="`${day.label} · ${day.detail}`"
              :tabindex="tabStop === index ? 0 : -1"
              class="relative size-(--cell) cursor-pointer rounded-[3px] outline-hidden"
              :class="day.color"
              @mouseenter="tooltipIndex = index"
              @mouseleave="hideTooltip(index)"
              @focus="focusDay(index)"
              @blur="hideTooltip(index)"
              @click="focusDay(index)"
              @keydown="moveFocus($event, index)"
            >
              <ATooltip
                v-if="tooltipIndex === index"
                popup-visible
                mini
                update-at-scroll
                class="pointer-events-none!"
                content-class="max-w-[min(350px,90vw)]! text-start! text-xs!"
                @update:popup-visible="!$event && hideTooltip(index)"
              >
                <span aria-hidden="true" class="absolute inset-0" />
                <template #content>
                  <div class="font-medium">{{ day.label }}</div>
                  <div>{{ day.detail }}</div>
                </template>
              </ATooltip>
            </button>
          </div>
        </div>
      </div>
    </div>
  </ACard>
</template>

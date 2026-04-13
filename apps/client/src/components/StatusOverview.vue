<template>
  <section class="px-3 py-1.5 bg-[var(--theme-bg-secondary)] border-b border-[var(--theme-border-primary)]">
    <div class="flex items-center flex-wrap gap-1.5 text-xs">
      <span class="inline-flex items-center gap-1 rounded border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] px-2 py-0.5">
        <span class="text-[var(--theme-text-tertiary)]">连接</span>
        <span class="font-semibold" :class="isConnected ? 'text-emerald-600' : 'text-rose-600'">
          {{ isConnected ? '在线' : '离线' }}
        </span>
      </span>
      <span class="inline-flex items-center gap-1 rounded border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] px-2 py-0.5">
        <span class="text-[var(--theme-text-tertiary)]">筛选后</span>
        <span class="font-semibold text-[var(--theme-text-primary)]">{{ totalEvents }}</span>
      </span>
      <span class="inline-flex items-center gap-1 rounded border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] px-2 py-0.5">
        <span class="text-[var(--theme-text-tertiary)]">活跃会话(15m)</span>
        <span class="font-semibold text-[var(--theme-text-primary)]">{{ activeSessions }}</span>
      </span>
      <span class="inline-flex items-center gap-1 rounded border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] px-2 py-0.5">
        <span class="text-[var(--theme-text-tertiary)]">来源应用</span>
        <span class="font-semibold text-[var(--theme-text-primary)]">{{ sourceCount }}</span>
      </span>
      <span class="inline-flex items-center gap-1 rounded border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] px-2 py-0.5">
        <span class="text-[var(--theme-text-tertiary)]">完成事件</span>
        <span class="font-semibold text-[var(--theme-text-primary)]">{{ completionCount }}</span>
      </span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import type { HookEvent } from '../types';

const props = defineProps<{
  events: HookEvent[];
  isConnected: boolean;
}>();

const now = ref(Date.now());
let timer: number | null = null;

const COMPLETION_TYPES = new Set(['Stop', 'SubagentStop']);

onMounted(() => {
  timer = window.setInterval(() => {
    now.value = Date.now();
  }, 30000);
});

onUnmounted(() => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
});

const totalEvents = computed(() => props.events.length);

const sourceCount = computed(() => new Set(props.events.map(event => event.source_app)).size);

const completionCount = computed(() =>
  props.events.filter(event => COMPLETION_TYPES.has(event.hook_event_type)).length
);

const activeSessions = computed(() => {
  const threshold = now.value - 15 * 60 * 1000;
  return new Set(
    props.events
      .filter(event => (event.timestamp ?? 0) >= threshold)
      .map(event => event.session_id)
  ).size;
});

</script>

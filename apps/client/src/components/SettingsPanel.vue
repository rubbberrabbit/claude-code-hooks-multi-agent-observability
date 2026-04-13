<template>
  <Teleport to="body">
    <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        class="fixed inset-0 bg-black/40"
        @click="$emit('close')"
      ></div>

      <div
        class="relative z-10 w-full max-w-2xl rounded-xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] shadow-2xl overflow-hidden"
        @click.stop
      >
        <header class="px-4 py-3 border-b border-[var(--theme-border-primary)] flex items-center justify-between">
          <div>
            <h2 class="text-lg font-semibold">设置</h2>
            <p class="text-xs text-[var(--theme-text-tertiary)]">按视图管理功能开关（自动保存）</p>
          </div>
          <button
            class="px-2.5 py-1 text-xs rounded border border-[var(--theme-border-secondary)] hover:bg-[var(--theme-hover-bg)]"
            @click="$emit('close')"
          >
            关闭
          </button>
        </header>

        <div class="px-4 pt-3">
          <div class="inline-flex rounded-md border border-[var(--theme-border-secondary)] overflow-hidden">
            <button
              class="px-3 py-1.5 text-xs transition"
              :class="activeTab === 'console'
                ? 'bg-[var(--theme-primary)] text-white'
                : 'bg-[var(--theme-bg-primary)] hover:bg-[var(--theme-hover-bg)]'"
              @click="activeTab = 'console'"
            >
              控制台
            </button>
            <button
              class="px-3 py-1.5 text-xs transition border-l border-[var(--theme-border-secondary)]"
              :class="activeTab === 'timeline'
                ? 'bg-[var(--theme-primary)] text-white'
                : 'bg-[var(--theme-bg-primary)] hover:bg-[var(--theme-hover-bg)]'"
              @click="activeTab = 'timeline'"
            >
              时间线
            </button>
          </div>
        </div>

        <div class="p-4 space-y-3">
          <template v-if="activeTab === 'console'">
            <section class="rounded-lg border border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] px-3 py-2.5 space-y-3">
              <button
                class="w-full flex items-center justify-between gap-3"
                @click="updateConsoleCompletionSoundEnabled(!settings.console.completionSoundEnabled)"
              >
                <div class="text-left">
                  <p class="text-sm font-medium">任务完成提示音</p>
                  <p class="text-xs text-[var(--theme-text-tertiary)]">
                    任务从运行中变为已完成时播放提示音
                  </p>
                </div>
                <span
                  class="inline-flex min-w-[52px] h-7 rounded-full p-1 transition"
                  :class="settings.console.completionSoundEnabled ? 'bg-emerald-500' : 'bg-slate-400'"
                >
                  <span
                    class="w-5 h-5 rounded-full bg-white transition"
                    :class="settings.console.completionSoundEnabled ? 'translate-x-5' : 'translate-x-0'"
                  ></span>
                </span>
              </button>

              <button
                class="w-full flex items-center justify-between gap-3"
                @click="updateConsoleCompletionPopupEnabled(!settings.console.completionPopupEnabled)"
              >
                <div class="text-left">
                  <p class="text-sm font-medium">任务完成弹窗</p>
                  <p class="text-xs text-[var(--theme-text-tertiary)]">
                    显示应用内弹窗；若系统通知权限已允许，会同时触发系统通知
                  </p>
                </div>
                <span
                  class="inline-flex min-w-[52px] h-7 rounded-full p-1 transition"
                  :class="settings.console.completionPopupEnabled ? 'bg-emerald-500' : 'bg-slate-400'"
                >
                  <span
                    class="w-5 h-5 rounded-full bg-white transition"
                    :class="settings.console.completionPopupEnabled ? 'translate-x-5' : 'translate-x-0'"
                  ></span>
                </span>
              </button>
            </section>
          </template>

          <template v-else>
            <section class="rounded-lg border border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] px-3 py-2.5 space-y-3">
              <button
                class="w-full flex items-center justify-between gap-3"
                @click="updateTimelineDefaultStickToBottom(!settings.timeline.defaultStickToBottom)"
              >
                <div class="text-left">
                  <p class="text-sm font-medium">默认自动滚动到最新</p>
                  <p class="text-xs text-[var(--theme-text-tertiary)]">
                    进入时间线时自动贴底，实时跟随最新事件
                  </p>
                </div>
                <span
                  class="inline-flex min-w-[52px] h-7 rounded-full p-1 transition"
                  :class="settings.timeline.defaultStickToBottom ? 'bg-emerald-500' : 'bg-slate-400'"
                >
                  <span
                    class="w-5 h-5 rounded-full bg-white transition"
                    :class="settings.timeline.defaultStickToBottom ? 'translate-x-5' : 'translate-x-0'"
                  ></span>
                </span>
              </button>

              <button
                class="w-full flex items-center justify-between gap-3"
                @click="updateTimelineShowPulseChart(!settings.timeline.showPulseChart)"
              >
                <div class="text-left">
                  <p class="text-sm font-medium">显示实时脉冲图</p>
                  <p class="text-xs text-[var(--theme-text-tertiary)]">
                    关闭后可为事件列表让出更多纵向空间
                  </p>
                </div>
                <span
                  class="inline-flex min-w-[52px] h-7 rounded-full p-1 transition"
                  :class="settings.timeline.showPulseChart ? 'bg-emerald-500' : 'bg-slate-400'"
                >
                  <span
                    class="w-5 h-5 rounded-full bg-white transition"
                    :class="settings.timeline.showPulseChart ? 'translate-x-5' : 'translate-x-0'"
                  ></span>
                </span>
              </button>
            </section>
          </template>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref } from 'vue';

interface PanelSettings {
  console: {
    completionSoundEnabled: boolean;
    completionPopupEnabled: boolean;
  };
  timeline: {
    defaultStickToBottom: boolean;
    showPulseChart: boolean;
  };
}

const props = defineProps<{
  isOpen: boolean;
  settings: PanelSettings;
}>();

const emit = defineEmits<{
  close: [];
  'update:settings': [settings: PanelSettings];
}>();

const activeTab = ref<'console' | 'timeline'>('console');

function updateConsoleCompletionSoundEnabled(enabled: boolean): void {
  emit('update:settings', {
    ...props.settings,
    console: {
      ...props.settings.console,
      completionSoundEnabled: enabled
    }
  });
}

function updateConsoleCompletionPopupEnabled(enabled: boolean): void {
  emit('update:settings', {
    ...props.settings,
    console: {
      ...props.settings.console,
      completionPopupEnabled: enabled
    }
  });
}

function updateTimelineDefaultStickToBottom(enabled: boolean): void {
  emit('update:settings', {
    ...props.settings,
    timeline: {
      ...props.settings.timeline,
      defaultStickToBottom: enabled
    }
  });
}

function updateTimelineShowPulseChart(enabled: boolean): void {
  emit('update:settings', {
    ...props.settings,
    timeline: {
      ...props.settings.timeline,
      showPulseChart: enabled
    }
  });
}
</script>

<template>
  <section class="h-full flex flex-col bg-[var(--theme-bg-secondary)]">
    <header class="px-4 py-3 border-b border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)]">
      <h2 class="text-base font-semibold">像素任务看板</h2>
      <p class="text-xs text-[var(--theme-text-tertiary)]">仅展示活跃会话（15 分钟内有事件）</p>
    </header>

    <div class="flex-1 overflow-y-auto p-4">
      <div
        v-if="!sessions.length"
        class="h-full grid place-items-center rounded-lg border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] text-[var(--theme-text-tertiary)]"
      >
        当前没有活跃会话
      </div>

      <div
        v-else
        class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3"
      >
        <article
          v-for="session in sessions"
          :key="session.key"
          class="rounded-lg border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] overflow-hidden cursor-pointer hover:border-[var(--theme-primary)] transition"
          @click="$emit('open-session', session.key)"
        >
          <header class="px-3 py-2 border-b border-[var(--theme-border-primary)]">
            <div class="flex items-center justify-between gap-2">
              <p class="text-sm font-medium truncate">{{ session.workspaceName }}</p>
              <span class="text-[11px] text-[var(--theme-text-tertiary)]">{{ session.sourceApp }}</span>
            </div>
            <p class="text-[11px] text-[var(--theme-text-tertiary)] truncate">{{ session.sessionId }}</p>
          </header>

          <div class="px-3 py-2.5">
            <div class="pixel-stage">
              <div
                class="pixel-character"
                :class="[
                  session.state === 'completed' ? 'state-completed' : '',
                  session.state === 'running' ? 'state-running' : '',
                  session.state === 'idle' && session.idleAction === 'coffee' ? 'state-idle-coffee' : '',
                  session.state === 'idle' && session.idleAction === 'music' ? 'state-idle-music' : '',
                  session.state === 'idle' && session.idleAction === 'walk' ? 'state-idle-walk' : ''
                ]"
              >
                <div class="pixel-head">
                  <span class="pixel-eye left"></span>
                  <span class="pixel-eye right"></span>
                </div>
                <div class="pixel-body"></div>
                <div class="pixel-leg left"></div>
                <div class="pixel-leg right"></div>
                <div class="pixel-prop" v-if="session.state === 'idle' && session.idleAction === 'coffee'">☕</div>
                <div class="pixel-prop" v-if="session.state === 'idle' && session.idleAction === 'music'">🎧</div>
                <div class="pixel-prop" v-if="session.state === 'idle' && session.idleAction === 'walk'">🚶</div>
              </div>

              <div class="pixel-bubble">
                <template v-if="session.state === 'completed'">
                  <p class="truncate">{{ session.bubbleText || '任务完成' }}</p>
                  <p v-if="session.unreadCount > 1" class="text-[10px] opacity-80">还有 {{ session.unreadCount - 1 }} 条完成消息</p>
                  <button
                    class="mt-1 text-[10px] px-1.5 py-0.5 rounded border border-[var(--theme-border-secondary)] hover:bg-[var(--theme-hover-bg)]"
                    @click.stop="$emit('mark-read', session.key)"
                  >
                    标记已读
                  </button>
                </template>
                <template v-else-if="session.state === 'running'">
                  <p>🤔 思考中...</p>
                </template>
                <template v-else>
                  <p>{{ idleActionLabel(session.idleAction) }}</p>
                </template>
              </div>
            </div>

            <div class="mt-2">
              <div class="flex items-center justify-between gap-2">
                <p class="text-sm font-medium line-clamp-1">{{ session.title }}</p>
                <span class="text-[10px] px-1.5 py-0.5 rounded border border-[var(--theme-border-secondary)] text-[var(--theme-text-tertiary)]">
                  {{ stateLabel(session.state) }}
                </span>
              </div>
              <p class="text-[11px] text-[var(--theme-text-tertiary)]">{{ session.updatedLabel }}</p>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
interface PixelBoardSessionVM {
  key: string;
  workspaceName: string;
  sourceApp: string;
  sessionId: string;
  title: string;
  state: 'completed' | 'running' | 'idle';
  idleAction: 'coffee' | 'music' | 'walk';
  bubbleText?: string;
  unreadCount: number;
  updatedLabel: string;
}

defineProps<{
  sessions: PixelBoardSessionVM[];
}>();

defineEmits<{
  'mark-read': [sessionKey: string];
  'open-session': [sessionKey: string];
}>();

function idleActionLabel(action: PixelBoardSessionVM['idleAction']): string {
  if (action === 'coffee') return '喝咖啡中';
  if (action === 'music') return '听音乐中';
  return '闲逛中';
}

function stateLabel(state: PixelBoardSessionVM['state']): string {
  if (state === 'completed') return '完成提醒';
  if (state === 'running') return '运行中';
  return '空闲';
}
</script>

<style scoped>
.pixel-stage {
  position: relative;
  min-height: 130px;
  border: 1px solid var(--theme-border-primary);
  background:
    linear-gradient(to right, color-mix(in srgb, var(--theme-border-primary) 50%, transparent) 1px, transparent 1px) 0 0 / 12px 12px,
    linear-gradient(to bottom, color-mix(in srgb, var(--theme-border-primary) 50%, transparent) 1px, transparent 1px) 0 0 / 12px 12px,
    color-mix(in srgb, var(--theme-bg-secondary) 84%, transparent);
  overflow: hidden;
}

.pixel-character {
  position: absolute;
  left: 18px;
  bottom: 10px;
  width: 54px;
  height: 84px;
  transform-origin: center bottom;
}

.pixel-head {
  position: absolute;
  left: 12px;
  top: 0;
  width: 28px;
  height: 22px;
  background: var(--theme-primary);
  border: 2px solid color-mix(in srgb, var(--theme-text-primary) 60%, transparent);
}

.pixel-eye {
  position: absolute;
  top: 8px;
  width: 4px;
  height: 4px;
  background: #fff;
}

.pixel-eye.left {
  left: 6px;
}

.pixel-eye.right {
  right: 6px;
}

.pixel-body {
  position: absolute;
  left: 9px;
  top: 26px;
  width: 34px;
  height: 28px;
  background: color-mix(in srgb, var(--theme-primary) 75%, #0f172a);
  border: 2px solid color-mix(in srgb, var(--theme-text-primary) 60%, transparent);
}

.pixel-leg {
  position: absolute;
  top: 56px;
  width: 11px;
  height: 24px;
  background: color-mix(in srgb, var(--theme-text-primary) 75%, #111827);
}

.pixel-leg.left {
  left: 13px;
}

.pixel-leg.right {
  right: 13px;
}

.pixel-prop {
  position: absolute;
  right: -7px;
  top: 30px;
  font-size: 18px;
  line-height: 1;
}

.pixel-bubble {
  position: absolute;
  right: 8px;
  top: 10px;
  max-width: 58%;
  min-height: 30px;
  padding: 6px 8px;
  border: 1px solid var(--theme-border-primary);
  background: color-mix(in srgb, var(--theme-bg-primary) 90%, transparent);
  font-size: 11px;
  line-height: 1.35;
}

.pixel-bubble::after {
  content: '';
  position: absolute;
  left: -5px;
  bottom: 8px;
  width: 8px;
  height: 8px;
  background: inherit;
  border-left: 1px solid var(--theme-border-primary);
  border-bottom: 1px solid var(--theme-border-primary);
  transform: rotate(45deg);
}

.state-completed {
  animation: pixel-jump 0.8s steps(2, end) infinite;
}

.state-running {
  animation: pixel-think 1.4s steps(2, end) infinite;
}

.state-idle-coffee {
  animation: pixel-sip 1.8s steps(2, end) infinite;
}

.state-idle-music {
  animation: pixel-music 1.2s steps(2, end) infinite;
}

.state-idle-walk {
  animation: pixel-walk 1.1s steps(2, end) infinite;
}

@keyframes pixel-jump {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

@keyframes pixel-think {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3px); }
}

@keyframes pixel-sip {
  0%, 100% { transform: rotate(0deg); }
  50% { transform: rotate(-5deg); }
}

@keyframes pixel-music {
  0%, 100% { transform: translateX(0); }
  50% { transform: translateX(3px); }
}

@keyframes pixel-walk {
  0%, 100% { transform: translateX(0); }
  50% { transform: translateX(6px); }
}
</style>

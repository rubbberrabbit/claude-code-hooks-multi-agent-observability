<template>
  <div class="h-screen bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)] flex flex-col">
    <header class="border-b border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)]/95 backdrop-blur">
      <div
        class="px-4 flex items-center justify-between mobile:flex-col mobile:items-start mobile:gap-2"
        :class="viewMode === 'timeline' ? 'py-2' : 'py-3'"
      >
        <div>
          <h1 class="font-semibold tracking-tight" :class="viewMode === 'timeline' ? 'text-lg' : 'text-xl'">
            {{ viewMode === 'timeline' ? '实时事件时间线' : viewMode === 'pixel' ? '像素任务看板' : 'Agent Console' }}
          </h1>
          <p class="text-xs text-[var(--theme-text-tertiary)]">
            {{ viewMode === 'timeline'
              ? '筛选 / 指标 / 脉冲图 / 事件流'
              : viewMode === 'pixel'
                ? '工作区活跃会话（15m）像素动态状态'
                : '工作区 / 会话线程 / 任务视图' }}
          </p>
        </div>
        <div class="flex items-center gap-2 mobile:w-full mobile:flex-wrap">
          <div class="inline-flex rounded-md border border-[var(--theme-border-secondary)] overflow-hidden">
            <button
              class="px-3 py-1.5 text-xs transition"
              :class="viewMode === 'console'
                ? 'bg-[var(--theme-primary)] text-white'
                : 'bg-[var(--theme-bg-primary)] hover:bg-[var(--theme-hover-bg)]'"
              @click="viewMode = 'console'"
            >
              控制台
            </button>
            <button
              class="px-3 py-1.5 text-xs transition border-l border-[var(--theme-border-secondary)]"
              :class="viewMode === 'timeline'
                ? 'bg-[var(--theme-primary)] text-white'
                : 'bg-[var(--theme-bg-primary)] hover:bg-[var(--theme-hover-bg)]'"
              @click="viewMode = 'timeline'"
            >
              时间线
            </button>
            <button
              class="px-3 py-1.5 text-xs transition border-l border-[var(--theme-border-secondary)]"
              :class="viewMode === 'pixel'
                ? 'bg-[var(--theme-primary)] text-white'
                : 'bg-[var(--theme-bg-primary)] hover:bg-[var(--theme-hover-bg)]'"
              @click="viewMode = 'pixel'"
            >
              像素看板
            </button>
          </div>
          <template v-if="viewMode === 'console'">
            <span class="px-2.5 py-1 rounded-full text-xs border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-tertiary)]">
              {{ workspaces.length }} 工作区
            </span>
            <span class="px-2.5 py-1 rounded-full text-xs border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-tertiary)]">
              {{ totalSessions }} 会话
            </span>
            <span class="px-2.5 py-1 rounded-full text-xs border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-tertiary)]">
              {{ totalRuns }} 任务
            </span>
          </template>
          <span
            v-else-if="viewMode === 'timeline'"
            class="px-2.5 py-1 rounded-full text-xs border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-tertiary)]"
          >
            {{ timelineFilteredEvents.length }} 条事件
          </span>
          <span
            v-else
            class="px-2.5 py-1 rounded-full text-xs border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-tertiary)]"
          >
            {{ pixelBoardSessions.length }} 活跃会话(15m)
          </span>
          <span
            class="px-2.5 py-1 rounded-full text-xs border"
            :class="isConnected ? 'border-emerald-600/40 bg-emerald-500/10 text-emerald-600' : 'border-rose-600/40 bg-rose-500/10 text-rose-600'"
          >
            {{ isConnected ? '已连接' : '未连接' }}
          </span>
          <button
            @click="showSettingsPanel = true"
            class="px-3 py-1.5 rounded-md text-xs border border-[var(--theme-border-secondary)] hover:bg-[var(--theme-hover-bg)] transition"
          >
            设置
          </button>
          <button
            @click="showThemeManager = true"
            class="px-3 py-1.5 rounded-md text-xs border border-[var(--theme-border-secondary)] hover:bg-[var(--theme-hover-bg)] transition"
          >
            主题
          </button>
        </div>
      </div>
    </header>

    <div v-if="viewMode === 'console'" class="flex-1 min-h-0 flex overflow-hidden mobile:flex-col">
      <aside class="w-[300px] mobile:w-full border-r border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)]/80 min-h-0 flex flex-col">
        <div class="px-3 py-2 border-b border-[var(--theme-border-primary)] space-y-2">
          <div class="flex items-center justify-between">
            <p class="text-xs font-medium text-[var(--theme-text-tertiary)] uppercase tracking-wide">Workspaces</p>
            <button
              class="text-[11px] px-2 py-0.5 rounded border border-[var(--theme-border-secondary)] hover:bg-[var(--theme-hover-bg)]"
              @click="resetWorkspaceFilters"
            >
              重置
            </button>
          </div>

          <div class="flex items-center gap-1">
            <button
              class="px-2 py-1 rounded text-[11px] border transition"
              :class="workspaceScope === 'all'
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-text-primary)]'
                : 'border-[var(--theme-border-secondary)] text-[var(--theme-text-tertiary)] hover:bg-[var(--theme-hover-bg)]'"
              @click="workspaceScope = 'all'"
            >
              全量
            </button>
            <button
              class="px-2 py-1 rounded text-[11px] border transition"
              :class="workspaceScope === 'active'
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-text-primary)]'
                : 'border-[var(--theme-border-secondary)] text-[var(--theme-text-tertiary)] hover:bg-[var(--theme-hover-bg)]'"
              @click="workspaceScope = 'active'"
            >
              当前使用(24h)
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-1">
            <button
              v-for="color in WORKSPACE_COLORS"
              :key="color.key"
              class="w-6 h-6 rounded border transition inline-flex items-center justify-center"
              :class="selectedColorFilters.includes(color.key)
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10'
                : 'border-[var(--theme-border-secondary)] hover:bg-[var(--theme-hover-bg)]'"
              :title="`筛选颜色：${color.label}`"
              @click="toggleColorFilter(color.key)"
            >
              <span class="w-2.5 h-2.5 rounded-full" :class="color.dotClass"></span>
            </button>
          </div>

          <div v-if="selectedWorkspace" class="pt-1 border-t border-[var(--theme-border-primary)]">
            <p class="text-[11px] text-[var(--theme-text-tertiary)] truncate mb-1">标记：{{ selectedWorkspace.name }}</p>
            <div class="flex flex-wrap items-center gap-1">
              <button
                v-for="color in WORKSPACE_COLORS"
                :key="`assign-${color.key}`"
                class="w-6 h-6 rounded border transition inline-flex items-center justify-center"
                :class="workspaceColorTags[selectedWorkspace.key] === color.key
                  ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10'
                  : 'border-[var(--theme-border-secondary)] hover:bg-[var(--theme-hover-bg)]'"
                :title="`标记颜色：${color.label}`"
                @click="setWorkspaceColor(selectedWorkspace.key, color.key)"
              >
                <span class="w-2.5 h-2.5 rounded-full" :class="color.dotClass"></span>
              </button>
              <button
                class="px-2 py-1 rounded text-[10px] border border-[var(--theme-border-secondary)] hover:bg-[var(--theme-hover-bg)]"
                @click="clearWorkspaceColor(selectedWorkspace.key)"
              >
                清除
              </button>
            </div>
          </div>
        </div>

        <div class="overflow-y-auto px-2 py-2 space-y-1">
          <button
            v-for="workspace in workspaces"
            :key="workspace.key"
            class="w-full text-left rounded-lg border p-2 transition"
            :class="workspace.key === selectedWorkspaceKey
              ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10'
              : 'border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] hover:bg-[var(--theme-hover-bg)]'"
            @click="selectedWorkspaceKey = workspace.key"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span
                    class="w-2 h-2 rounded-full shrink-0"
                    :class="workspace.colorTag ? colorDotClass(workspace.colorTag) : 'bg-slate-500/30'"
                  ></span>
                  <p class="font-medium truncate">{{ workspace.name }}</p>
                  <span
                    v-if="workspace.isActiveRecent"
                    class="px-1.5 py-0.5 rounded text-[10px] border border-emerald-500/50 text-emerald-500"
                  >
                    当前
                  </span>
                </div>
                <p class="text-[11px] text-[var(--theme-text-tertiary)] truncate">
                  {{ workspace.cwd || '未知路径' }}
                </p>
              </div>
              <div class="text-right shrink-0">
                <div class="flex items-center justify-end gap-1">
                  <p class="text-xs">{{ workspace.sessions.length }} 会话</p>
                  <span
                    v-if="workspace.unreadCount > 0"
                    class="inline-flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-semibold"
                  >
                    {{ workspace.unreadCount }}
                  </span>
                </div>
                <p class="text-[11px] text-[var(--theme-text-tertiary)]">{{ formatRelative(workspace.updatedAt) }}</p>
              </div>
            </div>
            <div class="mt-2 flex items-center gap-2 text-[11px] text-[var(--theme-text-tertiary)]">
              <span class="inline-flex items-center gap-1" title="运行中的会话数">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                {{ workspace.runningSessions }}
              </span>
              <span class="inline-flex items-center gap-1" title="非运行会话数（完成+用户停止）">
                <span class="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                {{ workspace.completedSessions }}
              </span>
              <span
                v-if="workspace.unreadCount > 0"
                class="inline-flex items-center gap-1"
                title="未读完成任务数"
              >
                <span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                {{ workspace.unreadCount }}
              </span>
            </div>
          </button>
        </div>
      </aside>

      <section class="w-[360px] mobile:w-full border-r border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] min-h-0 flex flex-col">
        <div class="px-3 py-2 border-b border-[var(--theme-border-primary)] flex items-center justify-between">
          <p class="text-xs font-medium text-[var(--theme-text-tertiary)] uppercase tracking-wide">Sessions</p>
          <div class="flex items-center gap-2">
            <p class="text-xs text-[var(--theme-text-tertiary)]">{{ selectedWorkspace?.name || '未选择工作区' }}</p>
            <p class="text-[10px] text-[var(--theme-text-tertiary)]">
              <span class="inline-flex items-center gap-1 mr-2"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>运行</span>
              <span class="inline-flex items-center gap-1 mr-2"><span class="w-1.5 h-1.5 rounded-full bg-slate-400"></span>完成</span>
              <span class="inline-flex items-center gap-1 mr-2"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>用户停</span>
            </p>
            <span
              v-if="selectedWorkspace && selectedWorkspace.unreadCount > 0"
              class="inline-flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-semibold"
            >
              {{ selectedWorkspace.unreadCount }}
            </span>
          </div>
        </div>
        <div class="overflow-y-auto px-2 py-2 space-y-2">
          <template v-if="selectedWorkspace?.sessions.length">
            <button
              v-for="session in selectedWorkspace.sessions"
              :key="session.key"
              class="w-full text-left rounded-lg border p-3 transition"
              :class="session.key === selectedSessionKey
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10'
                : 'border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] hover:bg-[var(--theme-hover-bg)]'"
              @click="handleSessionClick(session.key)"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="px-2 py-0.5 rounded-full text-[11px] border border-[var(--theme-border-secondary)]">
                    {{ session.sourceApp }}
                  </span>
                  <span
                    class="w-2 h-2 rounded-full"
                    :class="statusDotClass(session.status)"
                  ></span>
                  <span class="text-[11px] text-[var(--theme-text-tertiary)]">{{ sessionStatusLabel(session.status) }}</span>
                </div>
                <div class="flex items-center gap-1.5 text-right shrink-0 text-[11px] text-[var(--theme-text-tertiary)]">
                  <span>{{ session.runs.length }} 任务</span>
                  <span>{{ formatRelative(session.updatedAt) }}</span>
                  <span
                    v-if="session.unreadCount > 0"
                    class="inline-flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-semibold"
                  >
                    {{ session.unreadCount }}
                  </span>
                </div>
              </div>
              <p class="mt-2 font-medium truncate">{{ session.title }}</p>
              <p class="text-[11px] text-[var(--theme-text-tertiary)] truncate">{{ session.sessionId }}</p>
              <p class="mt-1 text-[11px] text-[var(--theme-text-tertiary)] line-clamp-2">{{ session.latestSummary }}</p>
            </button>
          </template>
          <div v-else class="p-4 text-sm text-[var(--theme-text-tertiary)]">当前工作区暂无会话</div>
        </div>
      </section>

      <main class="flex-1 min-h-0 bg-[var(--theme-bg-primary)] flex flex-col">
        <template v-if="selectedSession">
          <div class="px-4 py-3 border-b border-[var(--theme-border-primary)]">
            <div class="flex items-start justify-between gap-3 mobile:flex-col mobile:items-start">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded-full text-xs border border-[var(--theme-border-secondary)]">{{ selectedSession.sourceApp }}</span>
                  <span class="text-xs text-[var(--theme-text-tertiary)]">{{ sessionStatusLabel(selectedSession.status) }}</span>
                </div>
                <h2 class="mt-2 text-lg font-semibold truncate">{{ selectedSession.title }}</h2>
                <p class="text-xs text-[var(--theme-text-tertiary)] truncate">{{ selectedSession.sessionId }}</p>
                <p class="text-xs text-[var(--theme-text-tertiary)] truncate">{{ selectedSession.cwd || '未知工作路径' }}</p>
              </div>
              <div class="flex items-center gap-2 text-xs text-[var(--theme-text-tertiary)]">
                <span>{{ selectedSession.totalEvents }} events</span>
                <span>{{ selectedSession.toolCount }} tools</span>
                <span>{{ selectedSession.completionCount }} completions</span>
              </div>
            </div>
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="text-sm font-semibold uppercase tracking-wide text-[var(--theme-text-tertiary)]">对话任务</h3>
                <p class="text-[11px] text-[var(--theme-text-tertiary)]">每个任务通常对应一次用户输入到完成</p>
              </div>
              <span class="text-xs text-[var(--theme-text-tertiary)]">{{ selectedSession.runs.length }} 个任务</span>
            </div>

            <div
              v-for="run in selectedSession.runs"
              :key="run.id"
              class="w-full text-left rounded-lg border p-3 transition"
              :class="run.id === selectedRunId
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10'
                : 'border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] hover:bg-[var(--theme-hover-bg)]'"
              role="button"
              tabindex="0"
              @click="selectedRunId = run.id"
              @keydown.enter.prevent="selectedRunId = run.id"
              @keydown.space.prevent="selectedRunId = run.id"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-xs font-semibold text-[var(--theme-text-tertiary)]">#{{ run.sequence }}</span>
                  <span class="text-xs px-2 py-0.5 rounded-full border border-[var(--theme-border-secondary)]">{{ sessionStatusLabel(run.status) }}</span>
                  <span class="text-xs text-[var(--theme-text-tertiary)]">{{ formatTime(run.startedAt) }}</span>
                </div>
                <button
                  class="text-xs px-2 py-1 rounded border border-[var(--theme-border-secondary)] hover:bg-[var(--theme-hover-bg)]"
                  @click.stop="openRunDetails(run.id)"
                >
                  详情
                </button>
              </div>
              <div class="mt-2 space-y-1.5">
                <div class="rounded-md border border-sky-400/30 bg-sky-500/10 px-2.5 py-2">
                  <p class="text-[11px] font-medium text-sky-300">用户</p>
                  <p class="mt-0.5 text-sm leading-snug text-[var(--theme-text-primary)] line-clamp-3 whitespace-normal break-words">{{ run.userPrompt }}</p>
                </div>
                <div class="rounded-md border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-2">
                  <p class="text-[11px] font-medium text-emerald-300">模型</p>
                  <p class="mt-0.5 text-sm leading-snug text-[var(--theme-text-primary)] line-clamp-3 whitespace-normal break-words">{{ run.modelResponse }}</p>
                </div>
              </div>
              <p class="mt-1 text-[11px] text-[var(--theme-text-tertiary)]">
                {{ run.eventCount }} events · {{ run.toolCount }} tools · {{ run.completionCount }} terminal marks
              </p>
            </div>
          </div>
        </template>

        <div v-else class="h-full grid place-items-center text-[var(--theme-text-tertiary)]">暂无可展示的会话数据</div>
      </main>
    </div>

    <div
      v-if="viewMode === 'console' && showRunModal && selectedRun"
      class="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      @click.self="closeRunDetails"
    >
      <div class="w-full max-w-4xl max-h-[85vh] overflow-hidden rounded-xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] shadow-2xl">
        <div class="px-4 py-3 border-b border-[var(--theme-border-primary)] flex items-center justify-between">
          <div class="min-w-0">
            <p class="text-xs text-[var(--theme-text-tertiary)]">任务详情</p>
            <h3 class="font-semibold truncate">{{ selectedRun.title }}</h3>
            <p class="text-xs text-[var(--theme-text-tertiary)]">
              #{{ selectedRun.sequence }} · {{ sessionStatusLabel(selectedRun.status) }} · {{ formatTime(selectedRun.startedAt) }}
            </p>
          </div>
          <button class="px-2.5 py-1 text-sm rounded border border-[var(--theme-border-secondary)] hover:bg-[var(--theme-hover-bg)]" @click="closeRunDetails">
            关闭
          </button>
        </div>

        <div class="overflow-y-auto max-h-[72vh] p-4 space-y-3">
          <div class="rounded-lg border border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] p-3">
            <p class="text-sm">{{ selectedRun.summary }}</p>
            <p class="mt-1 text-[11px] text-[var(--theme-text-tertiary)]">
              {{ selectedRun.eventCount }} events · {{ selectedRun.toolCount }} tools · {{ selectedRun.completionCount }} terminal marks
            </p>
          </div>

          <div class="space-y-2">
            <div
              v-if="!selectedRunDialogueItems.length"
              class="rounded-md border border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] px-3 py-2 text-sm text-[var(--theme-text-tertiary)]"
            >
              该任务暂无可展示的“用户输入 / 模型回复”内容。
            </div>
            <div
              v-for="item in selectedRunDialogueItems"
              :key="item.id"
              class="rounded-md border border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)] px-3 py-2"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-medium">{{ item.label }}</span>
                <span class="text-[11px] text-[var(--theme-text-tertiary)]">{{ formatTime(item.timestamp) }}</span>
              </div>
              <p class="mt-1 text-sm text-[var(--theme-text-secondary)] whitespace-pre-wrap">{{ item.text }}</p>
            </div>
          </div>

          <details class="rounded-md border border-[var(--theme-border-primary)] bg-[var(--theme-bg-secondary)]">
            <summary class="px-3 py-2 text-xs cursor-pointer select-none text-[var(--theme-text-tertiary)]">
              查看原始事件（最近 40 条）
            </summary>
            <pre class="px-3 pb-3 text-[11px] overflow-auto max-h-72 text-[var(--theme-text-secondary)]">{{ selectedRunRaw }}</pre>
          </details>
        </div>
      </div>
    </div>

    <div v-if="viewMode === 'timeline'" class="flex-1 min-h-0 flex flex-col bg-[var(--theme-bg-primary)]">
      <FilterPanel
        :filters="timelineFilters"
        @update:filters="timelineFilters = $event"
      />

      <StatusOverview
        :events="timelineFilteredEvents"
        :is-connected="isConnected"
      />

      <LivePulseChart
        v-if="panelSettings.timeline.showPulseChart"
        :events="events"
        :filters="timelineFilters"
      />

      <EventTimeline
        :events="events"
        :filters="timelineFilters"
        :stick-to-bottom="stickToBottom"
        @update:stickToBottom="stickToBottom = $event"
      />

      <StickScrollButton
        :stick-to-bottom="stickToBottom"
        @toggle="stickToBottom = !stickToBottom"
      />
    </div>

    <div v-if="viewMode === 'pixel'" class="flex-1 min-h-0">
      <PixelBoard
        :sessions="pixelBoardSessions"
        @mark-read="markSessionAsRead"
        @open-session="openSessionFromPixelBoard"
      />
    </div>

    <div
      v-if="error"
      class="fixed right-4 bottom-4 rounded-md border border-rose-600/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-600"
    >
      {{ error }}
    </div>

    <div class="fixed right-4 top-16 z-50 space-y-2 pointer-events-none">
      <div
        v-for="toast in completionToasts"
        :key="toast.id"
        class="max-w-[320px] rounded-lg border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] shadow-lg px-3 py-2 pointer-events-auto"
      >
        <p class="text-sm font-semibold">✅ {{ toast.title }}</p>
        <p class="mt-0.5 text-xs text-[var(--theme-text-tertiary)]">{{ toast.body }}</p>
      </div>
    </div>

    <ThemeManager
      :is-open="showThemeManager"
      @close="showThemeManager = false"
    />

    <SettingsPanel
      :is-open="showSettingsPanel"
      :settings="panelSettings"
      @close="showSettingsPanel = false"
      @update:settings="panelSettings = $event"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import type { HookEvent } from './types';
import { useWebSocket } from './composables/useWebSocket';
import ThemeManager from './components/ThemeManager.vue';
import SettingsPanel from './components/SettingsPanel.vue';
import PixelBoard from './components/PixelBoard.vue';
import FilterPanel from './components/FilterPanel.vue';
import EventTimeline from './components/EventTimeline.vue';
import LivePulseChart from './components/LivePulseChart.vue';
import StickScrollButton from './components/StickScrollButton.vue';
import StatusOverview from './components/StatusOverview.vue';

type SessionStatus = 'running' | 'completed' | 'stopped';
type WorkspaceScope = 'all' | 'active';
type WorkspaceColor = 'red' | 'orange' | 'amber' | 'green' | 'blue' | 'purple';
type ViewMode = 'console' | 'timeline' | 'pixel';

interface WorkspaceColorOption {
  key: WorkspaceColor;
  label: string;
  dotClass: string;
}

interface TaskRunVM {
  id: string;
  sequence: number;
  title: string;
  userPrompt: string;
  modelResponse: string;
  status: SessionStatus;
  startedAt: number;
  endedAt?: number;
  eventCount: number;
  toolCount: number;
  completionCount: number;
  summary: string;
  events: HookEvent[];
}

interface SessionVM {
  key: string;
  workspaceKey: string;
  sourceApp: string;
  sessionId: string;
  cwd?: string;
  status: SessionStatus;
  title: string;
  latestSummary: string;
  startedAt: number;
  updatedAt: number;
  totalEvents: number;
  toolCount: number;
  completionCount: number;
  unreadCount: number;
  runs: TaskRunVM[];
}

interface WorkspaceVM {
  key: string;
  name: string;
  cwd?: string;
  colorTag?: WorkspaceColor;
  isActiveRecent: boolean;
  unreadCount: number;
  updatedAt: number;
  totalEvents: number;
  runningSessions: number;
  completedSessions: number;
  sessions: SessionVM[];
}

interface DialogueItem {
  id: string;
  label: string;
  text: string;
  timestamp: number;
}

interface TimelineFilters {
  sourceApp: string;
  sessionId: string;
  eventType: string;
}

interface ConsolePaneSettings {
  completionSoundEnabled: boolean;
  completionPopupEnabled: boolean;
}

interface TimelinePaneSettings {
  defaultStickToBottom: boolean;
  showPulseChart: boolean;
}

interface PanelSettings {
  console: ConsolePaneSettings;
  timeline: TimelinePaneSettings;
}

const COMPLETION_TYPES = new Set(['Stop', 'SubagentStop']);
const STOPPED_TYPES = new Set(['Abort']);
const ACTIVE_WORKSPACE_WINDOW_MS = 24 * 60 * 60 * 1000;
const STORAGE_WORKSPACE_SCOPE = 'agent-console.workspace-scope.v1';
const STORAGE_COLOR_FILTERS = 'agent-console.workspace-color-filters.v1';
const STORAGE_WORKSPACE_COLORS = 'agent-console.workspace-colors.v1';
const STORAGE_READ_COMPLETED = 'agent-console.read-completed-runs.v1';
const STORAGE_PANEL_SETTINGS = 'agent-console.panel-settings.v1';

const DEFAULT_PANEL_SETTINGS: PanelSettings = {
  console: {
    completionSoundEnabled: true,
    completionPopupEnabled: true
  },
  timeline: {
    defaultStickToBottom: true,
    showPulseChart: true
  }
};

interface CompletionToast {
  id: number;
  title: string;
  body: string;
}

type PixelIdleAction = 'coffee' | 'music' | 'walk';
type PixelSessionState = 'completed' | 'running' | 'idle';

interface PixelBoardSessionVM {
  key: string;
  workspaceName: string;
  sourceApp: string;
  sessionId: string;
  title: string;
  updatedAt: number;
  state: PixelSessionState;
  idleAction: PixelIdleAction;
  bubbleText?: string;
  unreadCount: number;
  updatedLabel: string;
}

const WORKSPACE_COLORS: WorkspaceColorOption[] = [
  { key: 'red', label: '红', dotClass: 'bg-rose-500' },
  { key: 'orange', label: '橙', dotClass: 'bg-orange-500' },
  { key: 'amber', label: '黄', dotClass: 'bg-amber-500' },
  { key: 'green', label: '绿', dotClass: 'bg-emerald-500' },
  { key: 'blue', label: '蓝', dotClass: 'bg-sky-500' },
  { key: 'purple', label: '紫', dotClass: 'bg-violet-500' }
];
const WORKSPACE_COLOR_SET = new Set<WorkspaceColor>(WORKSPACE_COLORS.map(item => item.key));
const ACTIVE_SESSION_WINDOW_MS = 15 * 60 * 1000;

const { events, isConnected, error } = useWebSocket('ws://localhost:4000/stream');

const showThemeManager = ref(false);
const showSettingsPanel = ref(false);
const viewMode = ref<ViewMode>('console');
const selectedWorkspaceKey = ref('');
const selectedSessionKey = ref('');
const selectedRunId = ref('');
const showRunModal = ref(false);
const panelSettings = ref<PanelSettings>(DEFAULT_PANEL_SETTINGS);
const stickToBottom = ref(DEFAULT_PANEL_SETTINGS.timeline.defaultStickToBottom);
const completionToasts = ref<CompletionToast[]>([]);
const workspaceScope = ref<WorkspaceScope>('all');
const selectedColorFilters = ref<WorkspaceColor[]>([]);
const workspaceColorTags = ref<Record<string, WorkspaceColor>>({});
const readCompletedRuns = ref<Record<string, string[]>>({});
const manuallyOpenedSessions = ref<Record<string, true>>({});
const runStatusSnapshot = ref<Record<string, SessionStatus>>({});
const timelineFilters = ref<TimelineFilters>({
  sourceApp: '',
  sessionId: '',
  eventType: ''
});
const nowTick = ref(Date.now());
let completionToastSeq = 1;
let completionAudioContext: AudioContext | null = null;
let nowTickTimer: number | null = null;

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore localStorage write errors
  }
}

const storedScope = readStorage<string>(STORAGE_WORKSPACE_SCOPE, 'all');
workspaceScope.value = storedScope === 'active' ? 'active' : 'all';

const storedColorFilters = readStorage<string[]>(STORAGE_COLOR_FILTERS, []);
selectedColorFilters.value = storedColorFilters.filter(
  color => WORKSPACE_COLOR_SET.has(color as WorkspaceColor)
) as WorkspaceColor[];

const storedWorkspaceColors = readStorage<Record<string, string>>(STORAGE_WORKSPACE_COLORS, {});
workspaceColorTags.value = Object.fromEntries(
  Object.entries(storedWorkspaceColors).filter(([, value]) => WORKSPACE_COLOR_SET.has(value as WorkspaceColor))
) as Record<string, WorkspaceColor>;

const storedReadCompleted = readStorage<Record<string, string[]>>(STORAGE_READ_COMPLETED, {});
readCompletedRuns.value = Object.fromEntries(
  Object.entries(storedReadCompleted).map(([sessionKey, runIds]) => [sessionKey, Array.isArray(runIds) ? runIds : []])
) as Record<string, string[]>;

const storedPanelSettings = readStorage<Partial<PanelSettings>>(STORAGE_PANEL_SETTINGS, {});
const legacyVoiceEnabled = (storedPanelSettings as any)?.console?.completionVoiceEnabled;
panelSettings.value = {
  console: {
    completionSoundEnabled: storedPanelSettings?.console?.completionSoundEnabled ?? legacyVoiceEnabled ?? DEFAULT_PANEL_SETTINGS.console.completionSoundEnabled,
    completionPopupEnabled: storedPanelSettings?.console?.completionPopupEnabled ?? DEFAULT_PANEL_SETTINGS.console.completionPopupEnabled
  },
  timeline: {
    defaultStickToBottom: storedPanelSettings?.timeline?.defaultStickToBottom ?? DEFAULT_PANEL_SETTINGS.timeline.defaultStickToBottom,
    showPulseChart: storedPanelSettings?.timeline?.showPulseChart ?? DEFAULT_PANEL_SETTINGS.timeline.showPulseChart
  }
};
stickToBottom.value = panelSettings.value.timeline.defaultStickToBottom;

watch(workspaceScope, value => {
  writeStorage(STORAGE_WORKSPACE_SCOPE, value);
});

watch(selectedColorFilters, value => {
  writeStorage(STORAGE_COLOR_FILTERS, value);
}, { deep: true });

watch(workspaceColorTags, value => {
  writeStorage(STORAGE_WORKSPACE_COLORS, value);
}, { deep: true });

watch(readCompletedRuns, value => {
  writeStorage(STORAGE_READ_COMPLETED, value);
}, { deep: true });

watch(panelSettings, value => {
  writeStorage(STORAGE_PANEL_SETTINGS, value);
}, { deep: true });

watch(() => panelSettings.value.timeline.defaultStickToBottom, value => {
  stickToBottom.value = value;
});

watch(() => panelSettings.value.console.completionPopupEnabled, enabled => {
  if (enabled) ensureNotificationPermission();
}, { immediate: true });

onMounted(() => {
  nowTickTimer = window.setInterval(() => {
    nowTick.value = Date.now();
  }, 30000);
});

onUnmounted(() => {
  if (nowTickTimer) {
    clearInterval(nowTickTimer);
    nowTickTimer = null;
  }
});

function eventTimestamp(event: HookEvent): number {
  return typeof event.timestamp === 'number' ? event.timestamp : 0;
}

function isLegacyAbortNotification(event: HookEvent): boolean {
  return event.hook_event_type === 'Notification' && event.payload?.event === 'turn_aborted';
}

function isStoppedEvent(event: HookEvent): boolean {
  return STOPPED_TYPES.has(event.hook_event_type) || isLegacyAbortNotification(event);
}

function isTerminalEvent(event: HookEvent): boolean {
  return COMPLETION_TYPES.has(event.hook_event_type) || isStoppedEvent(event);
}

function workspaceFromCwd(cwd: string): string {
  const normalized = cwd.replace(/\\/g, '/').replace(/\/+$/, '');
  if (!normalized) return cwd;
  const parts = normalized.split('/').filter(Boolean);
  return parts[parts.length - 1] || cwd;
}

function shortText(text: unknown, maxLength: number = 120): string {
  if (typeof text !== 'string' || !text) return '';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}

function compactText(text: unknown): string {
  if (typeof text !== 'string') return '';
  return text
    .replace(/\r/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactHeadline(text: unknown, maxLength: number = 120): string {
  if (typeof text !== 'string') return '';
  const lines = text
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);
  if (!lines.length) return '';
  const first = lines[0]
    .replace(/^#+\s*/, '')
    .replace(/^[-*>\d.\)\s]+/, '')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .trim();
  return shortText(first, maxLength);
}

function bestSessionThreadName(sessionEvents: HookEvent[]): string {
  for (let index = sessionEvents.length - 1; index >= 0; index -= 1) {
    const event = sessionEvents[index];
    const payload = event.payload || {};
    const threadName = compactHeadline(
      payload.session_thread_name ?? payload.session_description ?? payload.thread_name,
      84,
    );
    if (threadName) return threadName;
  }
  return '';
}

function stableHash(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function idleActionBySession(sessionKey: string): PixelIdleAction {
  const actions: PixelIdleAction[] = ['coffee', 'music', 'walk'];
  return actions[stableHash(sessionKey) % actions.length];
}

function playCompletionSound(): void {
  if (!panelSettings.value.console.completionSoundEnabled) return;
  if (typeof window === 'undefined') return;
  const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioContextCtor) return;

  try {
    if (!completionAudioContext) {
      completionAudioContext = new AudioContextCtor();
    }
    if (completionAudioContext.state === 'suspended') {
      completionAudioContext.resume().catch(() => undefined);
    }
    const now = completionAudioContext.currentTime;
    const notes = [880, 1318];
    notes.forEach((frequency, index) => {
      const start = now + index * 0.11;
      const oscillator = completionAudioContext!.createOscillator();
      const gainNode = completionAudioContext!.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      gainNode.gain.setValueAtTime(0.0001, start);
      gainNode.gain.exponentialRampToValueAtTime(0.09, start + 0.015);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, start + 0.17);
      oscillator.connect(gainNode);
      gainNode.connect(completionAudioContext!.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.18);
    });
  } catch {
    // ignore audio playback errors
  }
}

function ensureNotificationPermission(): void {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'default') return;
  Notification.requestPermission().catch(() => undefined);
}

function showCompletionPopup(title: string, body: string): void {
  if (!panelSettings.value.console.completionPopupEnabled) return;
  const toastId = completionToastSeq;
  completionToastSeq += 1;
  completionToasts.value = [...completionToasts.value, { id: toastId, title, body }].slice(-3);
  setTimeout(() => {
    completionToasts.value = completionToasts.value.filter(item => item.id !== toastId);
  }, 4500);

  if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
  if (Notification.permission === 'granted') {
    try {
      const notification = new Notification(title, { body, tag: `task-complete-${toastId}` });
      setTimeout(() => notification.close(), 4500);
    } catch {
      // ignore notification errors
    }
  }
}

function notifyCompletedRuns(runs: Array<{ workspaceName: string; run: TaskRunVM }>): void {
  if (!runs.length) return;
  const title = runs.length === 1 ? '任务已完成' : `${runs.length} 个任务已完成`;
  const body = runs.length === 1
    ? shortText(runs[0].run.title, 42)
    : shortText(runs.map(item => item.run.title).join('、'), 72);

  playCompletionSound();
  showCompletionPopup(title, body);
}

function resolveWorkspace(event: HookEvent): { key: string; name: string; cwd?: string } {
  const payload = event.payload || {};
  const cwdCandidates = [
    payload.cwd,
    payload.workspace_cwd,
    payload.project_path,
    payload.path
  ];
  const cwd = cwdCandidates.find(value => typeof value === 'string' && value.length > 0) as string | undefined;
  const workspaceName =
    (typeof payload.workspace === 'string' && payload.workspace) ||
    (cwd ? workspaceFromCwd(cwd) : '') ||
    event.source_app ||
    'unknown';
  return { key: workspaceName, name: workspaceName, cwd };
}

function eventSignature(event: HookEvent): string {
  const payload = event.payload || {};
  if (event.hook_event_type === 'AgentResponse') {
    return `AgentResponse:${shortText(payload.final_response, 200)}`;
  }
  if (event.hook_event_type === 'UserPromptSubmit') {
    return `UserPromptSubmit:${shortText(payload.prompt, 200)}`;
  }
  if (event.hook_event_type === 'PreToolUse' || event.hook_event_type === 'PostToolUse') {
    return `${event.hook_event_type}:${payload.call_id || ''}:${payload.tool_name || ''}:${shortText(payload.tool_output, 80)}`;
  }
  return `${event.hook_event_type}:${event.summary || ''}:${event.session_id}`;
}

function dedupeSessionEvents(sessionEvents: HookEvent[]): HookEvent[] {
  const output: HookEvent[] = [];
  let previousSignature = '';
  let previousTimestamp = 0;
  for (const event of sessionEvents) {
    const signature = eventSignature(event);
    const timestamp = eventTimestamp(event);
    if (signature === previousSignature && Math.abs(timestamp - previousTimestamp) <= 6000) {
      continue;
    }
    output.push(event);
    previousSignature = signature;
    previousTimestamp = timestamp;
  }
  return output;
}

function sessionStatusFromEvents(sessionEvents: HookEvent[]): SessionStatus {
  const latestEvent = sessionEvents[sessionEvents.length - 1];
  if (!latestEvent) return 'running';
  if (isStoppedEvent(latestEvent)) return 'stopped';
  if (COMPLETION_TYPES.has(latestEvent.hook_event_type)) return 'completed';
  return 'running';
}

function bestSessionSummary(sessionEvents: HookEvent[]): string {
  for (let index = sessionEvents.length - 1; index >= 0; index -= 1) {
    const event = sessionEvents[index];
    const payload = event.payload || {};
    if (event.hook_event_type === 'AgentResponse') {
      const text = shortText(payload.final_response, 180);
      if (text) return text;
    }
    if (event.hook_event_type === 'UserPromptSubmit') {
      const text = shortText(payload.prompt, 180);
      if (text) return `用户: ${text}`;
    }
    if (event.summary && !isGenericCompletionSummary(event)) return shortText(event.summary, 180);
  }
  return '暂无摘要';
}

function bestSessionTitle(sessionEvents: HookEvent[]): string {
  const descriptor = bestSessionThreadName(sessionEvents);
  if (descriptor) return descriptor;

  for (let index = sessionEvents.length - 1; index >= 0; index -= 1) {
    const event = sessionEvents[index];
    if (event.hook_event_type === 'UserPromptSubmit') {
      const prompt = compactHeadline(event.payload?.prompt, 44);
      if (prompt) return prompt;
    }
  }
  return `会话 ${sessionEvents[0]?.session_id?.slice(0, 8) || 'unknown'}`;
}

function runStatus(runEvents: HookEvent[]): SessionStatus {
  if (!runEvents.length) return 'running';
  const last = runEvents[runEvents.length - 1];
  if (isStoppedEvent(last)) return 'stopped';
  if (COMPLETION_TYPES.has(last.hook_event_type)) return 'completed';
  return 'running';
}

function runUserPrompt(runEvents: HookEvent[], sequence: number): string {
  for (const event of runEvents) {
    if (event.hook_event_type === 'UserPromptSubmit') {
      const prompt = shortText(compactText(event.payload?.prompt), 220);
      if (prompt) return prompt;
    }
  }
  return `任务 ${sequence}`;
}

function runModelResponse(runEvents: HookEvent[]): string {
  const lastEvent = runEvents[runEvents.length - 1];
  if (lastEvent && isStoppedEvent(lastEvent)) return '用户手动停止了本次任务';

  const responseParts: string[] = [];
  for (const event of runEvents) {
    if (event.hook_event_type !== 'AgentResponse') continue;
    const text = compactText(event.payload?.final_response);
    if (!text) continue;
    if (responseParts[responseParts.length - 1] === text) continue;
    responseParts.push(text);
  }
  if (responseParts.length) {
    return shortText(responseParts.join(' '), 360);
  }

  for (let index = runEvents.length - 1; index >= 0; index -= 1) {
    const event = runEvents[index];
    const payload = event.payload || {};
    if (event.hook_event_type === 'UserPromptSubmit') {
      const prompt = shortText(compactText(payload.prompt), 200);
      if (prompt) return `等待模型回复（用户输入：${prompt}）`;
    }
    if (event.summary && !isGenericCompletionSummary(event)) {
      return shortText(compactText(event.summary), 260);
    }
  }

  const latest = runEvents[runEvents.length - 1];
  if (!latest) return '暂无模型输出';
  if (COMPLETION_TYPES.has(latest.hook_event_type)) return '任务已完成';
  if (isStoppedEvent(latest)) return '用户手动停止了本次任务';
  return `事件：${latest.hook_event_type}`;
}

function isGenericCompletionSummary(event: HookEvent): boolean {
  if (!event.summary) return false;
  const normalized = event.summary.trim().toLowerCase();
  if (!normalized) return false;
  if (!COMPLETION_TYPES.has(event.hook_event_type)) return false;
  return normalized === 'task complete' || normalized === 'completed';
}

function isPreludeOnlyBucket(events: HookEvent[]): boolean {
  if (!events.length) return false;
  const meaningfulTypes = new Set(['UserPromptSubmit', 'AgentResponse', 'PreToolUse', 'PostToolUse', 'Stop', 'SubagentStop', 'Abort']);
  if (events.some(event => meaningfulTypes.has(event.hook_event_type) || isLegacyAbortNotification(event))) {
    return false;
  }
  return events.every(event => event.hook_event_type === 'Notification' || event.hook_event_type === 'PreCompact');
}

function buildRuns(sessionEvents: HookEvent[]): TaskRunVM[] {
  const orderedEvents = [...sessionEvents].sort((a, b) => eventTimestamp(a) - eventTimestamp(b));
  const runs: TaskRunVM[] = [];
  let currentBucket: HookEvent[] = [];
  let sequence = 1;

  const pushBucket = () => {
    if (!currentBucket.length) return;
    const bucket = currentBucket;
    currentBucket = [];
    if (isPreludeOnlyBucket(bucket)) return;
    const start = eventTimestamp(bucket[0]);
    const end = eventTimestamp(bucket[bucket.length - 1]);
    const tools = bucket.filter(event => event.hook_event_type === 'PreToolUse').length;
    const completionCount = bucket.filter(event => isTerminalEvent(event)).length;
    const status = runStatus(bucket);
    const userPrompt = runUserPrompt(bucket, sequence);
    const modelResponse = runModelResponse(bucket);
    runs.push({
      id: `${bucket[0].session_id}:${start}:${sequence}`,
      sequence,
      title: userPrompt,
      userPrompt,
      modelResponse,
      status,
      startedAt: start,
      endedAt: status === 'completed' ? end : undefined,
      eventCount: bucket.length,
      toolCount: tools,
      completionCount,
      summary: modelResponse,
      events: bucket
    });
    sequence += 1;
  };

  for (const event of orderedEvents) {
    if (event.hook_event_type === 'UserPromptSubmit' && currentBucket.length > 0) {
      pushBucket();
    }
    currentBucket.push(event);
    if (isTerminalEvent(event)) {
      pushBucket();
    }
  }
  pushBucket();
  return runs.reverse();
}

const workspaces = computed<WorkspaceVM[]>(() => {
  const now = nowTick.value;
  const selectedColors = new Set(selectedColorFilters.value);
  const hasSelectedColors = selectedColors.size > 0;

  const workspaceMap = new Map<string, {
    key: string;
    name: string;
    cwd?: string;
    updatedAt: number;
    totalEvents: number;
    sessions: Map<string, {
      key: string;
      sourceApp: string;
      sessionId: string;
      cwd?: string;
      events: HookEvent[];
    }>;
  }>();

  for (const event of events.value) {
    const workspace = resolveWorkspace(event);
    let workspaceEntry = workspaceMap.get(workspace.key);
    if (!workspaceEntry) {
      workspaceEntry = {
        key: workspace.key,
        name: workspace.name,
        cwd: workspace.cwd,
        updatedAt: 0,
        totalEvents: 0,
        sessions: new Map()
      };
      workspaceMap.set(workspace.key, workspaceEntry);
    }
    workspaceEntry.totalEvents += 1;
    workspaceEntry.updatedAt = Math.max(workspaceEntry.updatedAt, eventTimestamp(event));
    if (!workspaceEntry.cwd && workspace.cwd) workspaceEntry.cwd = workspace.cwd;

    const sessionKey = `${event.source_app}::${event.session_id}`;
    let sessionEntry = workspaceEntry.sessions.get(sessionKey);
    if (!sessionEntry) {
      sessionEntry = {
        key: sessionKey,
        sourceApp: event.source_app,
        sessionId: event.session_id,
        cwd: workspace.cwd,
        events: []
      };
      workspaceEntry.sessions.set(sessionKey, sessionEntry);
    }
    if (!sessionEntry.cwd && workspace.cwd) sessionEntry.cwd = workspace.cwd;
    sessionEntry.events.push(event);
  }

  const output: WorkspaceVM[] = [];
  for (const entry of workspaceMap.values()) {
    const sessions: SessionVM[] = [];
    for (const sessionEntry of entry.sessions.values()) {
      const ordered = [...sessionEntry.events].sort((a, b) => eventTimestamp(a) - eventTimestamp(b));
      const deduped = dedupeSessionEvents(ordered);
      const runs = buildRuns(deduped);
      sessions.push({
        key: sessionEntry.key,
        workspaceKey: entry.key,
        sourceApp: sessionEntry.sourceApp,
        sessionId: sessionEntry.sessionId,
        cwd: sessionEntry.cwd,
        status: sessionStatusFromEvents(deduped),
        title: bestSessionTitle(deduped),
        latestSummary: bestSessionSummary(deduped),
        startedAt: eventTimestamp(deduped[0]),
        updatedAt: eventTimestamp(deduped[deduped.length - 1]),
        totalEvents: deduped.length,
        toolCount: deduped.filter(event => event.hook_event_type === 'PreToolUse').length,
        completionCount: deduped.filter(event => isTerminalEvent(event)).length,
        unreadCount: 0,
        runs
      });
    }

    sessions.sort((a, b) => b.updatedAt - a.updatedAt);
    const sessionsWithUnread = sessions.map(session => {
      const readSet = new Set(readCompletedRuns.value[session.key] || []);
      const unreadCount = session.runs.reduce((count, run) => {
        if (run.status !== 'completed') return count;
        return readSet.has(run.id) ? count : count + 1;
      }, 0);
      return { ...session, unreadCount };
    });

    const isActiveRecent = sessionsWithUnread.some(session =>
      session.runs.some(run => now - run.startedAt <= ACTIVE_WORKSPACE_WINDOW_MS)
    );

    const colorTag = workspaceColorTags.value[entry.key];
    const unreadCount = sessionsWithUnread.reduce((sum, session) => sum + session.unreadCount, 0);

    output.push({
      key: entry.key,
      name: entry.name,
      cwd: entry.cwd,
      colorTag,
      isActiveRecent,
      unreadCount,
      updatedAt: entry.updatedAt,
      totalEvents: entry.totalEvents,
      runningSessions: sessionsWithUnread.filter(session => session.status === 'running').length,
      completedSessions: sessionsWithUnread.filter(session => session.status !== 'running').length,
      sessions: sessionsWithUnread
    });
  }

  const filtered = output.filter(workspace => {
    if (workspaceScope.value === 'all' && !hasSelectedColors) {
      return true;
    }

    const colorMatch = Boolean(workspace.colorTag && selectedColors.has(workspace.colorTag));
    if (workspaceScope.value === 'all') {
      return colorMatch;
    }
    if (!hasSelectedColors) {
      return workspace.isActiveRecent;
    }
    return workspace.isActiveRecent || colorMatch;
  });

  filtered.sort((a, b) => {
    if (b.runningSessions !== a.runningSessions) return b.runningSessions - a.runningSessions;
    return b.updatedAt - a.updatedAt;
  });
  return filtered;
});

function syncReadStateWithRunTransitions(nextWorkspaces: WorkspaceVM[]): void {
  if (!nextWorkspaces.length) {
    runStatusSnapshot.value = {};
    return;
  }

  const previousSnapshot = runStatusSnapshot.value;
  const nextSnapshot: Record<string, SessionStatus> = {};
  const nextRead: Record<string, string[]> = { ...readCompletedRuns.value };
  let readChanged = false;
  const validRunIds = new Set<string>();
  const newlyCompletedRuns: Array<{ workspaceName: string; run: TaskRunVM }> = [];

  for (const workspace of nextWorkspaces) {
    for (const session of workspace.sessions) {
      let readSet: Set<string> | null = null;
      const getReadSet = () => {
        if (!readSet) {
          readSet = new Set(nextRead[session.key] || []);
        }
        return readSet;
      };

      for (const run of session.runs) {
        validRunIds.add(run.id);
        nextSnapshot[run.id] = run.status;
        if (run.status !== 'completed') {
          continue;
        }

        const previousStatus = previousSnapshot[run.id];

        // 首次看到的历史完成任务，直接记为已读，避免一启动就爆红点
        if (previousStatus === undefined) {
          const set = getReadSet();
          if (!set.has(run.id)) {
            set.add(run.id);
            readChanged = true;
          }
          continue;
        }

        // 仅当运行中 -> 已完成，才产生新未读
        if (previousStatus === 'running') {
          const set = getReadSet();
          if (set.delete(run.id)) {
            readChanged = true;
          }
          newlyCompletedRuns.push({
            workspaceName: workspace.name,
            run
          });
        }
      }

      if (readSet) {
        nextRead[session.key] = [...readSet];
      }
    }
  }

  // 清理已经不存在的 run id，避免本地状态无限增长
  for (const [sessionKey, runIds] of Object.entries(nextRead)) {
    const filtered = runIds.filter(runId => validRunIds.has(runId));
    if (filtered.length !== runIds.length) {
      nextRead[sessionKey] = filtered;
      readChanged = true;
    }
  }

  runStatusSnapshot.value = nextSnapshot;
  if (readChanged) {
    readCompletedRuns.value = nextRead;
  }

  notifyCompletedRuns(newlyCompletedRuns);
}

watch(workspaces, nextWorkspaces => {
  syncReadStateWithRunTransitions(nextWorkspaces);

  if (!nextWorkspaces.length) {
    selectedWorkspaceKey.value = '';
    selectedSessionKey.value = '';
    selectedRunId.value = '';
    showRunModal.value = false;
    return;
  }
  if (!nextWorkspaces.some(workspace => workspace.key === selectedWorkspaceKey.value)) {
    selectedWorkspaceKey.value = nextWorkspaces[0].key;
  }
}, { immediate: true });

const selectedWorkspace = computed(() => {
  return workspaces.value.find(workspace => workspace.key === selectedWorkspaceKey.value) || null;
});

watch(selectedWorkspace, workspace => {
  if (!workspace?.sessions.length) {
    selectedSessionKey.value = '';
    selectedRunId.value = '';
    showRunModal.value = false;
    return;
  }
  if (!workspace.sessions.some(session => session.key === selectedSessionKey.value)) {
    selectedSessionKey.value = workspace.sessions[0].key;
  }
}, { immediate: true });

const selectedSession = computed(() => {
  if (!selectedWorkspace.value) return null;
  return selectedWorkspace.value.sessions.find(session => session.key === selectedSessionKey.value) || null;
});

watch(
  () => selectedSession.value?.runs.map(run => `${run.id}:${run.status}`).join('|'),
  () => {
    const session = selectedSession.value;
    if (!session) return;
    if (manuallyOpenedSessions.value[session.key]) {
      markSessionAsRead(session.key);
    }
  }
);

watch(selectedSession, session => {
  if (!session?.runs.length) {
    selectedRunId.value = '';
    showRunModal.value = false;
    return;
  }
  if (!session.runs.some(run => run.id === selectedRunId.value)) {
    selectedRunId.value = session.runs[0].id;
  }
}, { immediate: true });

const selectedRun = computed(() => {
  if (!selectedSession.value) return null;
  return selectedSession.value.runs.find(run => run.id === selectedRunId.value) || null;
});

const selectedRunDialogueItems = computed<DialogueItem[]>(() => {
  if (!selectedRun.value) return [];
  const dialogueEvents = selectedRun.value.events.filter(event =>
    event.hook_event_type === 'UserPromptSubmit' || event.hook_event_type === 'AgentResponse'
  );

  const output: DialogueItem[] = [];
  for (const event of dialogueEvents) {
    const label = event.hook_event_type === 'UserPromptSubmit' ? '用户输入' : '模型回复';
    const payload = event.payload || {};
    const text = event.hook_event_type === 'UserPromptSubmit'
      ? shortText(payload.prompt, 3000)
      : shortText(payload.final_response, 6000);
    if (!text) continue;

    const previous = output[output.length - 1];
    if (previous && previous.label === label) {
      previous.text = `${previous.text}\n\n${text}`;
      continue;
    }

    output.push({
      id: `${event.session_id}:${eventTimestamp(event)}:${output.length}`,
      label,
      text,
      timestamp: eventTimestamp(event)
    });
  }

  return output;
});

const selectedRunRaw = computed(() => {
  if (!selectedRun.value) return '';
  return JSON.stringify(selectedRun.value.events.slice(-40), null, 2);
});

const totalSessions = computed(() => workspaces.value.reduce((sum, workspace) => sum + workspace.sessions.length, 0));
const totalRuns = computed(() => workspaces.value.reduce((sum, workspace) => sum + workspace.sessions.reduce((inner, session) => inner + session.runs.length, 0), 0));

const timelineFilteredEvents = computed(() => {
  return events.value.filter(event => {
    if (timelineFilters.value.sourceApp && event.source_app !== timelineFilters.value.sourceApp) {
      return false;
    }
    if (timelineFilters.value.sessionId && event.session_id !== timelineFilters.value.sessionId) {
      return false;
    }
    if (timelineFilters.value.eventType && event.hook_event_type !== timelineFilters.value.eventType) {
      return false;
    }
    return true;
  });
});

const pixelBoardSessions = computed<PixelBoardSessionVM[]>(() => {
  const threshold = nowTick.value - ACTIVE_SESSION_WINDOW_MS;
  const sessions: PixelBoardSessionVM[] = [];

  for (const workspace of workspaces.value) {
    for (const session of workspace.sessions) {
      if (session.updatedAt < threshold) continue;
      const readSet = new Set(readCompletedRuns.value[session.key] || []);
      const unreadCompletedRuns = session.runs.filter(run => run.status === 'completed' && !readSet.has(run.id));
      const isRunning = session.status === 'running';

      let state: PixelSessionState = 'idle';
      if (isRunning) {
        state = 'running';
      } else if (unreadCompletedRuns.length > 0) {
        state = 'completed';
      }

      const latestUnreadRun = unreadCompletedRuns[0];
      const bubbleText = latestUnreadRun
        ? shortText((latestUnreadRun.summary || latestUnreadRun.title || '任务完成').replace(/^用户输入：/, ''), 30)
        : undefined;

      sessions.push({
        key: session.key,
        workspaceName: workspace.name,
        sourceApp: session.sourceApp,
        sessionId: session.sessionId,
        title: session.title,
        updatedAt: session.updatedAt,
        state,
        idleAction: idleActionBySession(session.key),
        bubbleText,
        unreadCount: unreadCompletedRuns.length,
        updatedLabel: formatRelative(session.updatedAt)
      });
    }
  }

  const stateWeight: Record<PixelSessionState, number> = {
    completed: 0,
    running: 1,
    idle: 2
  };

  return sessions.sort((left, right) => {
    const stateDiff = stateWeight[left.state] - stateWeight[right.state];
    if (stateDiff !== 0) return stateDiff;
    return right.updatedAt - left.updatedAt;
  });
});

function colorDotClass(color: WorkspaceColor): string {
  return WORKSPACE_COLORS.find(item => item.key === color)?.dotClass || 'bg-slate-500';
}

function toggleColorFilter(color: WorkspaceColor): void {
  if (selectedColorFilters.value.includes(color)) {
    selectedColorFilters.value = selectedColorFilters.value.filter(item => item !== color);
    return;
  }
  selectedColorFilters.value = [...selectedColorFilters.value, color];
}

function setWorkspaceColor(workspaceKey: string, color: WorkspaceColor): void {
  workspaceColorTags.value = {
    ...workspaceColorTags.value,
    [workspaceKey]: color
  };
}

function clearWorkspaceColor(workspaceKey: string): void {
  if (!workspaceColorTags.value[workspaceKey]) return;
  const next = { ...workspaceColorTags.value };
  delete next[workspaceKey];
  workspaceColorTags.value = next;
}

function resetWorkspaceFilters(): void {
  workspaceScope.value = 'all';
  selectedColorFilters.value = [];
}

function markSessionAsRead(sessionKey: string): void {
  const session = workspaces.value
    .flatMap(workspace => workspace.sessions)
    .find(item => item.key === sessionKey);
  if (!session) return;

  const completedRunIds = session.runs
    .filter(run => run.status === 'completed')
    .map(run => run.id);
  if (!completedRunIds.length) return;

  const existing = new Set(readCompletedRuns.value[sessionKey] || []);
  let changed = false;
  for (const runId of completedRunIds) {
    if (!existing.has(runId)) {
      existing.add(runId);
      changed = true;
    }
  }
  if (!changed) return;

  readCompletedRuns.value = {
    ...readCompletedRuns.value,
    [sessionKey]: [...existing]
  };
}

function handleSessionClick(sessionKey: string): void {
  selectedSessionKey.value = sessionKey;
  manuallyOpenedSessions.value = {
    ...manuallyOpenedSessions.value,
    [sessionKey]: true
  };
  markSessionAsRead(sessionKey);
}

function openSessionFromPixelBoard(sessionKey: string): void {
  const workspace = workspaces.value.find(item => item.sessions.some(session => session.key === sessionKey));
  if (workspace) {
    selectedWorkspaceKey.value = workspace.key;
  }
  handleSessionClick(sessionKey);
}

function openRunDetails(runId: string): void {
  selectedRunId.value = runId;
  showRunModal.value = true;
}

function closeRunDetails(): void {
  showRunModal.value = false;
}

function formatTime(timestamp: number): string {
  if (!timestamp) return '--';
  return new Date(timestamp).toLocaleString();
}

function formatRelative(timestamp: number): string {
  if (!timestamp) return '--';
  const deltaSeconds = Math.floor((Date.now() - timestamp) / 1000);
  if (deltaSeconds < 60) return '刚刚';
  const deltaMinutes = Math.floor(deltaSeconds / 60);
  if (deltaMinutes < 60) return `${deltaMinutes} 分钟前`;
  const deltaHours = Math.floor(deltaMinutes / 60);
  if (deltaHours < 24) return `${deltaHours} 小时前`;
  const deltaDays = Math.floor(deltaHours / 24);
  return `${deltaDays} 天前`;
}

function sessionStatusLabel(status: SessionStatus): string {
  if (status === 'running') return '运行中';
  if (status === 'stopped') return '用户停止';
  return '已完成';
}

function statusDotClass(status: SessionStatus): string {
  if (status === 'running') return 'bg-emerald-500';
  if (status === 'stopped') return 'bg-amber-500';
  return 'bg-slate-400';
}
</script>

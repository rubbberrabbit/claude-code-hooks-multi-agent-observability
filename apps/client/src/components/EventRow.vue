<template>
  <div 
    class="group relative p-2 mobile:p-1.5 rounded-md transition-all duration-200 cursor-pointer border border-[var(--theme-border-primary)] hover:border-[var(--theme-primary)] bg-[var(--theme-bg-primary)]"
    :class="{ 'ring-1 ring-[var(--theme-primary)] border-[var(--theme-primary)]': isExpanded }"
    @click="toggleExpanded"
  >
    <!-- App color indicator -->
    <div 
      class="absolute left-0 top-0 bottom-0 w-1 rounded-l-md"
      :style="{ backgroundColor: appHexColor }"
    ></div>
    
    <!-- Session color indicator -->
    <div 
      class="absolute left-1.5 top-0 bottom-0 w-0.5"
      :class="gradientClass"
    ></div>
    
    <div class="ml-2.5">
      <!-- Desktop Layout: Original horizontal layout -->
      <div class="hidden mobile:block mb-1.5">
        <!-- Mobile: App + Time on first row -->
        <div class="flex items-center justify-between mb-1">
          <span 
            class="text-[11px] font-semibold text-[var(--theme-text-primary)] px-1.5 py-0.5 rounded-full border bg-[var(--theme-bg-tertiary)]"
            :style="{ ...appBgStyle, ...appBorderStyle }"
          >
            {{ event.source_app }}
          </span>
          <span class="text-xs text-[var(--theme-text-tertiary)] font-medium">
            {{ formatTime(event.timestamp) }}
          </span>
        </div>
        
        <!-- Mobile: Session + Event Type on second row -->
        <div class="flex items-center space-x-2">
          <span class="text-[11px] text-[var(--theme-text-secondary)] px-1.5 py-0.5 rounded-full border bg-[var(--theme-bg-tertiary)]/50" :class="borderColorClass">
            {{ sessionIdShort }}
          </span>
          <span class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--theme-primary)] text-white">
            <span class="mr-1 text-xs">{{ hookEmoji }}</span>
            {{ hookTypeLabel }}
          </span>
        </div>
      </div>

      <!-- Desktop Layout: Original single row layout -->
      <div class="flex items-center justify-between mb-1.5 mobile:hidden">
        <div class="flex items-center space-x-2">
          <span 
            class="text-[11px] font-semibold text-[var(--theme-text-primary)] px-1.5 py-0.5 rounded-full border bg-[var(--theme-bg-tertiary)]"
            :style="{ ...appBgStyle, ...appBorderStyle }"
          >
            {{ event.source_app }}
          </span>
          <span class="text-[11px] text-[var(--theme-text-secondary)] px-1.5 py-0.5 rounded-full border bg-[var(--theme-bg-tertiary)]/50" :class="borderColorClass">
            {{ sessionIdShort }}
          </span>
          <span class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--theme-primary)] text-white">
            <span class="mr-1 text-xs">{{ hookEmoji }}</span>
            {{ hookTypeLabel }}
          </span>
        </div>
        <span class="text-[11px] text-[var(--theme-text-tertiary)]">
          {{ formatTime(event.timestamp) }}
        </span>
      </div>
      
      <!-- Tool info and Summary - Desktop Layout -->
      <div class="flex items-center justify-between gap-2 mb-1 mobile:hidden">
        <div v-if="toolInfo" class="text-xs text-[var(--theme-text-secondary)] font-medium truncate">
          <span class="font-medium">{{ toolInfo.tool }}</span>
          <span v-if="toolInfo.detail" class="ml-2 text-[var(--theme-text-tertiary)]" :class="{ 'italic': event.hook_event_type === 'UserPromptSubmit' }">{{ toolInfo.detail }}</span>
        </div>
        
        <!-- Summary aligned to the right -->
        <div v-if="event.summary" class="max-w-[60%] px-2 py-0.5 bg-[var(--theme-primary)]/8 border border-[var(--theme-primary)]/20 rounded-md">
          <span class="text-[11px] text-[var(--theme-text-primary)] font-medium">
            <span class="mr-1">📝</span>
            {{ event.summary }}
          </span>
        </div>
      </div>

      <!-- Tool info and Summary - Mobile Layout -->
      <div class="space-y-1.5 hidden mobile:block mb-1.5">
        <div v-if="toolInfo" class="text-xs text-[var(--theme-text-secondary)] font-semibold w-full">
          <span class="font-medium">{{ toolInfo.tool }}</span>
          <span v-if="toolInfo.detail" class="ml-2 text-[var(--theme-text-tertiary)]" :class="{ 'italic': event.hook_event_type === 'UserPromptSubmit' }">{{ toolInfo.detail }}</span>
        </div>
        
        <div v-if="event.summary" class="w-full px-2 py-0.5 bg-[var(--theme-primary)]/10 border border-[var(--theme-primary)]/30 rounded-md">
          <span class="text-[11px] text-[var(--theme-text-primary)] font-semibold">
            <span class="mr-1">📝</span>
            {{ event.summary }}
          </span>
        </div>
      </div>
      
      <!-- Expanded content -->
      <div v-if="isExpanded" class="mt-1.5 pt-1.5 border-t border-[var(--theme-border-primary)] rounded-b-md p-1.5 space-y-1.5">
        <!-- Payload -->
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <h4 class="text-xs font-semibold text-[var(--theme-primary)] flex items-center">
              <span class="mr-1 text-sm">📦</span>
              事件载荷
            </h4>
            <button
              @click.stop="copyPayload"
              class="px-2 py-0.5 text-[11px] font-medium rounded-md bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] text-white transition-all duration-200 flex items-center space-x-1"
            >
              <span>{{ copyButtonText }}</span>
            </button>
          </div>
          <pre class="text-[11px] text-[var(--theme-text-primary)] bg-[var(--theme-bg-tertiary)] p-1.5 rounded-md overflow-x-auto max-h-56 overflow-y-auto font-mono border border-[var(--theme-border-secondary)]">{{ formattedPayload }}</pre>
        </div>
        
        <!-- Chat transcript button -->
        <div v-if="event.chat && event.chat.length > 0" class="flex justify-end">
          <button
            @click.stop="!isMobile && (showChatModal = true)"
            :class="[
              'px-4 py-2 mobile:px-3 mobile:py-1.5 font-bold rounded-lg transition-all duration-200 flex items-center space-x-1.5 shadow-md hover:shadow-lg',
              isMobile 
                ? 'bg-[var(--theme-bg-quaternary)] cursor-not-allowed opacity-50 text-[var(--theme-text-quaternary)] border border-[var(--theme-border-tertiary)]' 
                : 'bg-[var(--theme-primary)] hover:bg-[var(--theme-primary-dark)] text-white border border-[var(--theme-primary-dark)]'
            ]"
            :disabled="isMobile"
          >
            <span class="text-base mobile:text-sm">💬</span>
            <span class="text-sm mobile:text-xs font-medium">
              {{ isMobile ? '移动端不可用' : `查看对话转录（${event.chat.length} 条）` }}
            </span>
          </button>
        </div>
      </div>
    </div>
    <!-- Chat Modal -->
    <ChatTranscriptModal 
      v-if="event.chat && event.chat.length > 0"
      :is-open="showChatModal"
      :chat="event.chat"
      @close="showChatModal = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import type { HookEvent } from '../types';
import { useMediaQuery } from '../composables/useMediaQuery';
import ChatTranscriptModal from './ChatTranscriptModal.vue';
import { getEventTypeLabel } from '../utils/eventTypeLabel';

const props = defineProps<{
  event: HookEvent;
  gradientClass: string;
  colorClass: string;
  appGradientClass: string;
  appColorClass: string;
  appHexColor: string;
}>();

const isExpanded = ref(false);
const showChatModal = ref(false);
const copyButtonText = ref('📋 复制');

// Media query for responsive design
const { isMobile } = useMediaQuery();

const toggleExpanded = () => {
  isExpanded.value = !isExpanded.value;
};

const sessionIdShort = computed(() => {
  return props.event.session_id.slice(0, 8);
});

const hookEmoji = computed(() => {
  const emojiMap: Record<string, string> = {
    'PreToolUse': '🔧',
    'PostToolUse': '✅',
    'Notification': '🔔',
    'Stop': '🛑',
    'SubagentStop': '👥',
    'PreCompact': '📦',
    'UserPromptSubmit': '💬',
    'AgentResponse': '💭'
  };
  return emojiMap[props.event.hook_event_type] || '❓';
});

const hookTypeLabel = computed(() => getEventTypeLabel(props.event.hook_event_type, 'short'));

const borderColorClass = computed(() => {
  // Convert bg-color-500 to border-color-500
  return props.colorClass.replace('bg-', 'border-');
});


const appBorderStyle = computed(() => {
  return {
    borderColor: props.appHexColor
  };
});

const appBgStyle = computed(() => {
  // Use the hex color with 20% opacity
  return {
    backgroundColor: props.appHexColor + '33' // Add 33 for 20% opacity in hex
  };
});

const formattedPayload = computed(() => {
  return JSON.stringify(props.event.payload, null, 2);
});

const toolInfo = computed(() => {
  const payload = props.event.payload;
  
  // Handle AgentResponse events
  if (props.event.hook_event_type === 'AgentResponse' && payload.final_response) {
    return {
      tool: '模型回复：',
      detail: `"${payload.final_response.slice(0, 150)}${payload.final_response.length > 150 ? '...' : ''}"`
    };
  }
  
  // Handle UserPromptSubmit events
  if (props.event.hook_event_type === 'UserPromptSubmit' && payload.prompt) {
    return {
      tool: '用户输入：',
      detail: `"${payload.prompt.slice(0, 100)}${payload.prompt.length > 100 ? '...' : ''}"`
    };
  }
  
  // Handle tool-based events
  if (payload.tool_name) {
    const info: { tool: string; detail?: string } = { tool: payload.tool_name };
    
    if (payload.tool_input) {
      if (payload.tool_input.command) {
        info.detail = payload.tool_input.command.slice(0, 50) + (payload.tool_input.command.length > 50 ? '...' : '');
      } else if (payload.tool_input.file_path) {
        info.detail = payload.tool_input.file_path.split('/').pop();
      } else if (payload.tool_input.pattern) {
        info.detail = payload.tool_input.pattern;
      }
    }
    
    return info;
  }
  
  return null;
});

const formatTime = (timestamp?: number) => {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleTimeString();
};

const copyPayload = async () => {
  try {
    await navigator.clipboard.writeText(formattedPayload.value);
    copyButtonText.value = '✅ 已复制';
    setTimeout(() => {
      copyButtonText.value = '📋 复制';
    }, 2000);
  } catch (err) {
    console.error('Failed to copy:', err);
    copyButtonText.value = '❌ 失败';
    setTimeout(() => {
      copyButtonText.value = '📋 复制';
    }, 2000);
  }
};
</script>

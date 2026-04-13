<template>
  <div class="border-b border-[var(--theme-border-primary)] px-3 py-1.5 bg-[var(--theme-bg-primary)]">
    <div class="grid grid-cols-4 gap-2 mobile:grid-cols-1">
      <div class="min-w-0">
        <label class="block text-xs font-semibold text-[var(--theme-text-tertiary)] mb-1">
          来源应用
        </label>
        <select
          v-model="localFilters.sourceApp"
          @change="updateFilters"
          class="w-full px-2 py-1 text-xs border border-[var(--theme-border-secondary)] rounded-md focus:ring-1 focus:ring-[var(--theme-primary)]/30 focus:border-[var(--theme-primary)] bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)]"
        >
          <option value="">全部应用</option>
          <option v-for="app in filterOptions.source_apps" :key="app" :value="app">
            {{ app }}
          </option>
        </select>
      </div>
      
      <div class="min-w-0">
        <label class="block text-xs font-semibold text-[var(--theme-text-tertiary)] mb-1">
          会话 ID
        </label>
        <select
          v-model="localFilters.sessionId"
          @change="updateFilters"
          class="w-full px-2 py-1 text-xs border border-[var(--theme-border-secondary)] rounded-md focus:ring-1 focus:ring-[var(--theme-primary)]/30 focus:border-[var(--theme-primary)] bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)]"
        >
          <option value="">全部会话</option>
          <option v-for="session in filterOptions.session_ids" :key="session" :value="session">
            {{ session.slice(0, 8) }}...
          </option>
        </select>
      </div>
      
      <div class="min-w-0">
        <label class="block text-xs font-semibold text-[var(--theme-text-tertiary)] mb-1">
          事件类型
        </label>
        <select
          v-model="localFilters.eventType"
          @change="updateFilters"
          class="w-full px-2 py-1 text-xs border border-[var(--theme-border-secondary)] rounded-md focus:ring-1 focus:ring-[var(--theme-primary)]/30 focus:border-[var(--theme-primary)] bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)]"
        >
          <option value="">全部类型</option>
          <option v-for="type in filterOptions.hook_event_types" :key="type" :value="type">
            {{ getEventTypeLabel(type, 'full') }}
          </option>
        </select>
      </div>
      
      <div class="flex items-end">
        <button
          @click="clearFilters"
          :disabled="!hasActiveFilters"
          class="w-full px-2 py-1 text-xs font-medium border border-[var(--theme-border-secondary)] rounded-md transition"
          :class="hasActiveFilters
            ? 'hover:bg-[var(--theme-hover-bg)] text-[var(--theme-text-primary)]'
            : 'opacity-50 cursor-not-allowed text-[var(--theme-text-tertiary)]'"
        >
          清空筛选
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import type { FilterOptions } from '../types';
import { getEventTypeLabel } from '../utils/eventTypeLabel';

const props = defineProps<{
  filters: {
    sourceApp: string;
    sessionId: string;
    eventType: string;
  };
}>();

const emit = defineEmits<{
  'update:filters': [filters: typeof props.filters];
}>();

const filterOptions = ref<FilterOptions>({
  source_apps: [],
  session_ids: [],
  hook_event_types: []
});

const localFilters = ref({ ...props.filters });
let refreshTimer: number | null = null;

const hasActiveFilters = computed(() => {
  return localFilters.value.sourceApp || localFilters.value.sessionId || localFilters.value.eventType;
});

const updateFilters = () => {
  emit('update:filters', { ...localFilters.value });
};

const clearFilters = () => {
  localFilters.value = {
    sourceApp: '',
    sessionId: '',
    eventType: ''
  };
  updateFilters();
};

const fetchFilterOptions = async () => {
  try {
    const response = await fetch('http://localhost:4000/events/filter-options');
    if (response.ok) {
      filterOptions.value = await response.json();
    }
  } catch (error) {
    console.error('Failed to fetch filter options:', error);
  }
};

onMounted(() => {
  fetchFilterOptions();
  // Refresh filter options periodically
  refreshTimer = window.setInterval(fetchFilterOptions, 10000);
});

onUnmounted(() => {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
});
</script>

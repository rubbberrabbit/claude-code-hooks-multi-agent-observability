import { ref, onMounted, onUnmounted } from 'vue';
import type { HookEvent, WebSocketMessage } from '../types';

export function useWebSocket(url: string) {
  const events = ref<HookEvent[]>([]);
  const isConnected = ref(false);
  const error = ref<string | null>(null);
  
  let ws: WebSocket | null = null;
  let reconnectTimeout: number | null = null;
  
  // Get max events from environment variable or use default
  const maxEvents = parseInt(import.meta.env.VITE_MAX_EVENTS_TO_DISPLAY || '3000');

  const eventKey = (event: HookEvent) => {
    const timestamp = event.timestamp || 0;
    const id = event.id ?? 'noid';
    return `${id}|${event.source_app}|${event.session_id}|${event.hook_event_type}|${timestamp}`;
  };

  const seenEventKeys = new Set<string>();

  const appendEvent = (event: HookEvent) => {
    const key = eventKey(event);
    if (seenEventKeys.has(key)) {
      const index = events.value.findIndex(existing => eventKey(existing) === key);
      if (index >= 0) {
        const existing = events.value[index];
        const existingThreadName =
          existing.payload?.session_thread_name ??
          existing.payload?.session_description ??
          existing.payload?.thread_name;
        const nextThreadName =
          event.payload?.session_thread_name ??
          event.payload?.session_description ??
          event.payload?.thread_name;

        if (!existingThreadName && nextThreadName) {
          events.value[index] = {
            ...existing,
            ...event,
            payload: {
              ...existing.payload,
              ...event.payload,
            },
            summary: event.summary ?? existing.summary,
          };
        }
      }
      return;
    }
    seenEventKeys.add(key);
    events.value.push(event);
  };

  const trimEvents = () => {
    if (events.value.length <= maxEvents) return;
    const keep = events.value.slice(-maxEvents);
    events.value = keep;
    seenEventKeys.clear();
    for (const event of keep) {
      seenEventKeys.add(eventKey(event));
    }
  };

  const appendEvents = (incoming: HookEvent[]) => {
    for (const event of incoming) {
      appendEvent(event);
    }
    // Keep chronological order only when bulk appending (initial/fetch)
    events.value.sort((left, right) => (left.timestamp || 0) - (right.timestamp || 0));
    trimEvents();
  };

  const fetchRecentEvents = async () => {
    try {
      const response = await fetch(`http://localhost:4000/events/recent?limit=${maxEvents}`);
      if (!response.ok) return;
      const recentEvents = (await response.json()) as HookEvent[];
      if (Array.isArray(recentEvents)) {
        appendEvents(recentEvents);
      }
    } catch (err) {
      console.warn('Failed to fetch recent events:', err);
    }
  };
  
  const connect = () => {
    try {
      ws = new WebSocket(url);
      
      ws.onopen = () => {
        console.log('WebSocket connected');
        isConnected.value = true;
        error.value = null;
        fetchRecentEvents();
      };
      
      ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          
          if (message.type === 'initial') {
            const initialEvents = Array.isArray(message.data) ? message.data : [];
            appendEvents(initialEvents);
          } else if (message.type === 'event') {
            const newEvent = message.data as HookEvent;
            appendEvent(newEvent);
            trimEvents();
          }
        } catch (err) {
          console.error('Failed to parse WebSocket message:', err);
        }
      };
      
      ws.onerror = (err) => {
        console.error('WebSocket error:', err);
        error.value = 'WebSocket connection error';
      };
      
      ws.onclose = () => {
        console.log('WebSocket disconnected');
        isConnected.value = false;
        
        // Attempt to reconnect after 3 seconds
        reconnectTimeout = window.setTimeout(() => {
          console.log('Attempting to reconnect...');
          connect();
        }, 3000);
      };
    } catch (err) {
      console.error('Failed to connect:', err);
      error.value = 'Failed to connect to server';
    }
  };
  
  const disconnect = () => {
    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }
    
    if (ws) {
      ws.close();
      ws = null;
    }
  };
  
  onMounted(() => {
    connect();
  });
  
  onUnmounted(() => {
    disconnect();
  });
  
  return {
    events,
    isConnected,
    error
  };
}

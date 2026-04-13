import { existsSync, openSync, closeSync, readSync, readdirSync, statSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import type { HookEvent } from './types';

type OnEvent = (event: HookEvent) => void;

interface IngestState {
  offsets: Record<string, number>;
}

interface SessionContext {
  cwd: string;
  workspace: string;
  sourceApp: string;
}

interface CodexIngestorOptions {
  sessionsDir: string;
  sourceApp: string;
  stateFile: string;
  pollIntervalMs: number;
  tailLines: number;
}

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

function nowMs(): number {
  return Date.now();
}

function isoToMs(timestamp: unknown): number {
  if (typeof timestamp !== 'string' || !timestamp) return nowMs();
  const value = Date.parse(timestamp);
  return Number.isNaN(value) ? nowMs() : value;
}

function truncateText(value: unknown, limit: number): unknown {
  if (typeof value !== 'string') return value;
  if (value.length <= limit) return value;
  return `${value.slice(0, limit)}\n...<truncated ${value.length - limit} chars>`;
}

function safeJsonParse(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return { raw: truncateText(value, 4000) };
  }
}

function sessionIdFromPath(filePath: string): string {
  const name = basename(filePath);
  let lastMatch: string | null = null;
  UUID_RE.lastIndex = 0;
  while (true) {
    const match = UUID_RE.exec(name);
    if (!match) break;
    lastMatch = match[0];
  }
  if (lastMatch) return lastMatch;
  return name.replace('.jsonl', '');
}

function workspaceFromCwd(cwd: string): string {
  const normalized = cwd.replace(/\\/g, '/').replace(/\/+$/, '');
  if (!normalized) return cwd;
  const parts = normalized.split('/').filter(Boolean);
  return parts[parts.length - 1] || cwd;
}

function normalizeSourceApp(value: unknown, fallback: string): string {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (raw === 'paseo') return 'paseo';
  if (raw === 'codex' || raw === 'codex desktop') return 'codex';
  return fallback;
}

function eventSummary(hookEventType: string, payload: Record<string, unknown>): string | undefined {
  if (hookEventType === 'UserPromptSubmit') {
    const prompt = payload.prompt;
    if (typeof prompt === 'string' && prompt) return prompt.slice(0, 120);
  }
  if (hookEventType === 'AgentResponse') {
    const response = payload.final_response;
    if (typeof response === 'string' && response) return response.slice(0, 120);
  }
  if (hookEventType === 'PreToolUse') {
    const toolName = payload.tool_name;
    if (typeof toolName === 'string' && toolName) return `${toolName} start`;
  }
  if (hookEventType === 'PostToolUse') {
    const toolName = payload.tool_name;
    if (typeof toolName === 'string' && toolName) return `${toolName} done`;
  }
  if (hookEventType === 'Stop') {
    const lastAgentMessage = payload.last_agent_message;
    if (typeof lastAgentMessage === 'string' && lastAgentMessage.trim()) {
      const headline = lastAgentMessage
        .split('\n')
        .map(line => line.trim())
        .find(Boolean);
      if (headline) return headline.slice(0, 120);
    }
    const stopReason = payload.stop_reason;
    if (typeof stopReason === 'string' && stopReason) return `task stopped (${stopReason})`;
    return 'task complete';
  }
  if (hookEventType === 'Abort') {
    return 'user stopped';
  }
  return undefined;
}

function listRolloutFiles(rootDir: string): string[] {
  if (!existsSync(rootDir)) return [];

  const output: string[] = [];
  const queue = [rootDir];
  while (queue.length > 0) {
    const directory = queue.pop()!;
    let entries: any[] = [];
    try {
      entries = readdirSync(directory, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const name = String(entry.name);
      const fullPath = join(directory, name);
      if (entry.isDirectory()) {
        queue.push(fullPath);
        continue;
      }
      if (entry.isFile() && name.startsWith('rollout-') && name.endsWith('.jsonl')) {
        output.push(fullPath);
      }
    }
  }

  output.sort((left, right) => {
    try {
      return statSync(left).mtimeMs - statSync(right).mtimeMs;
    } catch {
      return 0;
    }
  });
  return output;
}

function loadState(path: string): IngestState {
  try {
    const raw = readFileSync(path, 'utf8');
    const parsed = JSON.parse(raw) as Partial<IngestState>;
    if (parsed && typeof parsed === 'object' && parsed.offsets && typeof parsed.offsets === 'object') {
      return { offsets: parsed.offsets as Record<string, number> };
    }
  } catch {
    // ignore invalid state
  }
  return { offsets: {} };
}

function saveState(path: string, state: IngestState): void {
  const directory = path.split('/').slice(0, -1).join('/');
  if (directory) {
    mkdirSync(directory, { recursive: true });
  }
  writeFileSync(path, JSON.stringify(state), 'utf8');
}

function tailOffset(filePath: string, tailLines: number): number {
  if (tailLines <= 0) return 0;
  let fd: number | null = null;
  try {
    const size = statSync(filePath).size;
    if (size <= 0) return 0;
    fd = openSync(filePath, 'r');
    const chunk = Buffer.allocUnsafe(8192);
    let position = size;
    let newlines = 0;
    while (position > 0) {
      const readSize = Math.min(chunk.length, position);
      position -= readSize;
      const bytesRead = readSync(fd, chunk, 0, readSize, position);
      for (let index = bytesRead - 1; index >= 0; index -= 1) {
        if (chunk[index] === 0x0a) {
          newlines += 1;
          if (newlines > tailLines) {
            return position + index + 1;
          }
        }
      }
    }
    return 0;
  } catch {
    return 0;
  } finally {
    if (fd !== null) closeSync(fd);
  }
}

function readLinesFromOffset(filePath: string, startOffset: number): { lines: string[]; nextOffset: number } {
  const lines: string[] = [];
  let fd: number | null = null;
  try {
    fd = openSync(filePath, 'r');
    const decoder = new StringDecoder('utf8');
    const buffer = Buffer.allocUnsafe(64 * 1024);
    let filePos = startOffset;
    let processedOffset = startOffset;
    let remainder = '';

    while (true) {
      const bytesRead = readSync(fd, buffer, 0, buffer.length, filePos);
      if (bytesRead <= 0) break;
      filePos += bytesRead;
      remainder += decoder.write(buffer.subarray(0, bytesRead));

      while (true) {
        const newlineIndex = remainder.indexOf('\n');
        if (newlineIndex < 0) break;
        const rawLine = remainder.slice(0, newlineIndex);
        remainder = remainder.slice(newlineIndex + 1);
        const line = rawLine.replace(/\r$/, '');
        lines.push(line);
        processedOffset += Buffer.byteLength(rawLine, 'utf8') + 1;
      }
    }

    remainder += decoder.end();
    return { lines, nextOffset: processedOffset };
  } finally {
    if (fd !== null) closeSync(fd);
  }
}

function preloadSessionContext(
  filePath: string,
  sourceApp: string,
  sessionContextById: Map<string, SessionContext>,
): void {
  let fd: number | null = null;
  try {
    fd = openSync(filePath, 'r');
    const decoder = new StringDecoder('utf8');
    const buffer = Buffer.allocUnsafe(4096);
    let readPos = 0;
    let text = '';
    let linesRead = 0;

    while (linesRead < 8) {
      const bytesRead = readSync(fd, buffer, 0, buffer.length, readPos);
      if (bytesRead <= 0) break;
      readPos += bytesRead;
      text += decoder.write(buffer.subarray(0, bytesRead));

      while (linesRead < 8) {
        const newlineIndex = text.indexOf('\n');
        if (newlineIndex < 0) break;
        const line = text.slice(0, newlineIndex).replace(/\r$/, '');
        text = text.slice(newlineIndex + 1);
        linesRead += 1;
        if (!line) continue;

        let record: any;
        try {
          record = JSON.parse(line);
        } catch {
          continue;
        }
        const payload = record?.payload;
        if (!payload || typeof payload !== 'object') continue;
        if (record.type !== 'session_meta' && record.type !== 'turn_context') continue;
        if (typeof payload.cwd !== 'string' || !payload.cwd) continue;

        const sessionId = (typeof payload.id === 'string' && payload.id)
          || (typeof payload.session_id === 'string' && payload.session_id)
          || sessionIdFromPath(filePath);
        const existing = sessionContextById.get(sessionId);
        const resolvedSourceApp = record.type === 'session_meta'
          ? normalizeSourceApp(payload.originator, sourceApp)
          : existing?.sourceApp || sourceApp;
        sessionContextById.set(sessionId, {
          cwd: payload.cwd,
          workspace: workspaceFromCwd(payload.cwd),
          sourceApp: resolvedSourceApp,
        });
        return;
      }
    }
  } catch {
    // ignore
  } finally {
    if (fd !== null) closeSync(fd);
  }
}

function mapRecordToEvent(
  record: any,
  filePath: string,
  sourceApp: string,
  callNameById: Map<string, string>,
  sessionContextById: Map<string, SessionContext>
): HookEvent | null {
  const recordType = record?.type;
  const payload = record?.payload;
  if (!payload || typeof payload !== 'object') return null;

  const fileSessionId = sessionIdFromPath(filePath);
  if (recordType === 'session_meta' || recordType === 'turn_context') {
    const sessionId = (typeof payload.id === 'string' && payload.id)
      || (typeof payload.session_id === 'string' && payload.session_id)
      || fileSessionId;
    if (typeof payload.cwd === 'string' && payload.cwd) {
      const existing = sessionContextById.get(sessionId);
      const resolvedSourceApp = recordType === 'session_meta'
        ? normalizeSourceApp(payload.originator, sourceApp)
        : existing?.sourceApp || sourceApp;
      sessionContextById.set(sessionId, {
        cwd: payload.cwd,
        workspace: workspaceFromCwd(payload.cwd),
        sourceApp: resolvedSourceApp,
      });
    }
    return null;
  }

  let hookEventType: string | null = null;
  let mappedPayload: Record<string, unknown> = {};

  if (recordType === 'event_msg') {
    const payloadType = payload.type;
    if (payloadType === 'user_message') {
      hookEventType = 'UserPromptSubmit';
      mappedPayload = {
        prompt: truncateText(payload.message, 8000),
        images: payload.images,
        local_images: payload.local_images
      };
    } else if (payloadType === 'agent_message') {
      hookEventType = 'AgentResponse';
      mappedPayload = {
        final_response: truncateText(payload.message, 12000)
      };
    } else if (payloadType === 'task_complete') {
      const lastAgentMessage = typeof payload.last_agent_message === 'string'
        ? truncateText(payload.last_agent_message, 12000)
        : undefined;
      hookEventType = 'Stop';
      mappedPayload = {
        stop_reason: payload.stop_reason,
        turn_id: payload.turn_id,
        ...(lastAgentMessage ? { last_agent_message: lastAgentMessage } : {})
      };
    } else if (payloadType === 'turn_aborted') {
      hookEventType = 'Abort';
      mappedPayload = {
        event: 'turn_aborted',
        stop_reason: 'user_aborted',
        turn_id: payload.turn_id
      };
    } else if (payloadType === 'task_started') {
      hookEventType = 'Notification';
      mappedPayload = {
        event: 'task_started',
        turn_id: payload.turn_id,
        model_context_window: payload.model_context_window
      };
    }
  } else if (recordType === 'response_item') {
    const payloadType = payload.type;
    if (payloadType === 'function_call') {
      hookEventType = 'PreToolUse';
      const toolName = (typeof payload.name === 'string' && payload.name) ? payload.name : 'unknown_tool';
      const callId = typeof payload.call_id === 'string' ? payload.call_id : undefined;
      if (callId) callNameById.set(callId, toolName);
      mappedPayload = {
        tool_name: toolName,
        tool_input: safeJsonParse(payload.arguments),
        call_id: callId
      };
    } else if (payloadType === 'function_call_output') {
      hookEventType = 'PostToolUse';
      const callId = typeof payload.call_id === 'string' ? payload.call_id : undefined;
      const toolName = (callId && callNameById.get(callId)) || payload.name || 'unknown_tool';
      mappedPayload = {
        tool_name: toolName,
        call_id: callId,
        tool_output: truncateText(payload.output, 12000)
      };
    }
  } else if (recordType === 'compacted') {
    hookEventType = 'PreCompact';
    mappedPayload = { event: 'context_compacted' };
  }

  if (!hookEventType) return null;

  const sessionId = (typeof payload.id === 'string' && payload.id)
    || (typeof payload.session_id === 'string' && payload.session_id)
    || fileSessionId;

  const context = sessionContextById.get(sessionId);
  if (context) {
    if (!('cwd' in mappedPayload)) mappedPayload.cwd = context.cwd;
    if (!('workspace' in mappedPayload)) mappedPayload.workspace = context.workspace;
    if (!('session_originator' in mappedPayload)) mappedPayload.session_originator = context.sourceApp;
  } else if (typeof mappedPayload.cwd === 'string' && mappedPayload.cwd) {
    mappedPayload.workspace = workspaceFromCwd(mappedPayload.cwd);
  }

  const event: HookEvent = {
    source_app: context?.sourceApp || sourceApp,
    session_id: sessionId,
    hook_event_type: hookEventType,
    payload: mappedPayload,
    timestamp: isoToMs(record.timestamp)
  };

  const summary = eventSummary(hookEventType, mappedPayload);
  if (summary) event.summary = summary;
  return event;
}

function resolveOptions(): CodexIngestorOptions {
  const home = process.env.HOME || Bun.env.HOME || '';
  return {
    sessionsDir: Bun.env.CODEX_SESSIONS_DIR || `${home}/.codex/sessions`,
    sourceApp: Bun.env.OBSERVE_SOURCE_APP || 'codex',
    stateFile: Bun.env.CODEX_BRIDGE_STATE || `${home}/.codex/codex-observe-bridge-state.json`,
    pollIntervalMs: Math.max(250, Number(Bun.env.CODEX_BRIDGE_POLL_INTERVAL || '1') * 1000),
    tailLines: Math.max(0, Number(Bun.env.CODEX_BRIDGE_TAIL_LINES || '300'))
  };
}

export function startCodexIngestor(onEvent: OnEvent): (() => void) | null {
  const options = resolveOptions();
  if (!existsSync(options.sessionsDir)) {
    console.log(`[codex-ingestor] sessions dir not found: ${options.sessionsDir}`);
    return null;
  }

  const state = loadState(options.stateFile);
  const callNameById = new Map<string, string>();
  const sessionContextById = new Map<string, SessionContext>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const persistState = () => {
    try {
      saveState(options.stateFile, state);
    } catch (error) {
      console.warn('[codex-ingestor] failed to save state:', error);
    }
  };

  const ingestOnce = () => {
    const files = listRolloutFiles(options.sessionsDir);
    for (const filePath of files) {
      preloadSessionContext(filePath, options.sourceApp, sessionContextById);

      let offset: number = state.offsets[filePath] ?? Number.NaN;
      if (!Number.isFinite(offset) || offset < 0) {
        offset = tailOffset(filePath, options.tailLines);
      }

      let size = 0;
      try {
        size = statSync(filePath).size;
      } catch {
        continue;
      }
      if (size < offset) offset = 0;
      if (size === offset) {
        state.offsets[filePath] = offset;
        continue;
      }

      const { lines, nextOffset } = readLinesFromOffset(filePath, offset);
      for (const line of lines) {
        if (!line.trim()) continue;
        let record: any;
        try {
          record = JSON.parse(line);
        } catch {
          continue;
        }
        const event = mapRecordToEvent(record, filePath, options.sourceApp, callNameById, sessionContextById);
        if (!event) continue;
        try {
          onEvent(event);
        } catch (error) {
          console.error('[codex-ingestor] event handler error:', error);
        }
      }
      state.offsets[filePath] = nextOffset;
    }
    persistState();
  };

  const tick = () => {
    if (stopped) return;
    try {
      ingestOnce();
    } catch (error) {
      console.error('[codex-ingestor] ingest error:', error);
    }
    if (!stopped) {
      timer = setTimeout(tick, options.pollIntervalMs);
    }
  };

  tick();
  console.log(`[codex-ingestor] enabled sessions=${options.sessionsDir}`);
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    persistState();
  };
}

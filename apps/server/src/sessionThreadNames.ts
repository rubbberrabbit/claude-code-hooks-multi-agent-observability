import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

type SessionThreadMap = Record<string, string>;

const CACHE_TTL_MS = 5000;

let lastRefreshAt = 0;
let cachedCodexMap: SessionThreadMap = {};
let cachedPaseoMap: SessionThreadMap = {};

function resolveSessionIndexPath(): string {
  const home = process.env.HOME || Bun.env.HOME || '';
  return Bun.env.CODEX_SESSION_INDEX || `${home}/.codex/session_index.jsonl`;
}

function resolvePaseoAgentsRoot(): string {
  const home = process.env.HOME || Bun.env.HOME || '';
  return Bun.env.PASEO_AGENTS_DIR || `${home}/.paseo/agents`;
}

function normalizeThreadName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim();
}

function normalizeSourceApp(value: unknown): string {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!raw) return 'codex';
  if (raw === 'paseo') return 'paseo';
  return 'codex';
}

function readCodexSessionIndex(path: string): SessionThreadMap {
  const nextMap: SessionThreadMap = {};
  if (!existsSync(path)) return nextMap;
  const content = readFileSync(path, 'utf8');
  const lines = content.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let record: any;
    try {
      record = JSON.parse(trimmed);
    } catch {
      continue;
    }
    const id = typeof record?.id === 'string' ? record.id.trim() : '';
    const threadName = normalizeThreadName(record?.thread_name);
    if (!id || !threadName) continue;
    nextMap[id] = threadName;
  }
  return nextMap;
}

function listJsonFilesRecursively(rootDir: string): string[] {
  if (!existsSync(rootDir)) return [];
  const output: string[] = [];
  const queue = [rootDir];
  while (queue.length > 0) {
    const current = queue.pop()!;
    let entries: any[] = [];
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const fullPath = join(current, String(entry.name));
      if (entry.isDirectory()) {
        queue.push(fullPath);
        continue;
      }
      if (entry.isFile() && String(entry.name).endsWith('.json')) {
        output.push(fullPath);
      }
    }
  }
  return output;
}

function readPaseoAgentTitles(rootDir: string): SessionThreadMap {
  const nextMap: SessionThreadMap = {};
  const files = listJsonFilesRecursively(rootDir);
  for (const filePath of files) {
    let record: any;
    try {
      record = JSON.parse(readFileSync(filePath, 'utf8'));
    } catch {
      continue;
    }
    if (record?.internal === true) continue;

    const title = normalizeThreadName(
      record?.title ?? record?.persistence?.metadata?.title ?? record?.config?.title,
    );
    if (!title) continue;

    const sessionCandidates = [
      record?.runtimeInfo?.sessionId,
      record?.persistence?.sessionId,
      record?.persistence?.metadata?.threadId,
    ]
      .map((value: unknown) => (typeof value === 'string' ? value.trim() : ''))
      .filter(Boolean);

    for (const sessionId of sessionCandidates) {
      if (!nextMap[sessionId]) {
        nextMap[sessionId] = title;
      }
    }
  }
  return nextMap;
}

function ensureCache(): void {
  const now = Date.now();
  if (now - lastRefreshAt < CACHE_TTL_MS) return;

  const indexPath = resolveSessionIndexPath();
  const paseoAgentsRoot = resolvePaseoAgentsRoot();

  let codexNames: SessionThreadMap = {};
  let paseoNames: SessionThreadMap = {};
  try {
    codexNames = readCodexSessionIndex(indexPath);
  } catch {
    codexNames = {};
  }
  try {
    paseoNames = readPaseoAgentTitles(paseoAgentsRoot);
  } catch {
    paseoNames = {};
  }

  cachedCodexMap = codexNames;
  cachedPaseoMap = paseoNames;
  lastRefreshAt = now;
}

function getThreadNameBySource(sourceApp: string, sessionId: string): string | undefined {
  ensureCache();
  if (sourceApp === 'paseo') return cachedPaseoMap[sessionId];
  return cachedCodexMap[sessionId];
}

export function normalizeEventSourceApp<T extends { source_app: string; session_id: string }>(event: T): T {
  const normalized = normalizeSourceApp(event.source_app);
  if (normalized !== 'codex') {
    if (normalized === event.source_app) return event;
    return { ...event, source_app: normalized };
  }

  ensureCache();
  if (cachedPaseoMap[event.session_id]) {
    return { ...event, source_app: 'paseo' as T['source_app'] };
  }
  if (normalized === event.source_app) return event;
  return { ...event, source_app: normalized as T['source_app'] };
}

export function enrichEventWithSessionThreadName<
  T extends { source_app: string; session_id: string; payload: Record<string, any> },
>(event: T): T {
  const existingThreadName = normalizeThreadName(
    event.payload?.session_thread_name ?? event.payload?.session_description ?? event.payload?.thread_name,
  );
  if (existingThreadName) return event;

  const threadName = getThreadNameBySource(normalizeSourceApp(event.source_app), event.session_id);
  if (!threadName) return event;

  return {
    ...event,
    payload: {
      ...event.payload,
      session_thread_name: threadName,
      session_description: threadName,
    },
  };
}


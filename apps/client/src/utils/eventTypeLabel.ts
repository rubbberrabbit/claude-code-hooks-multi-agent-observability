const EVENT_TYPE_LABELS: Record<string, { short: string; full: string }> = {
  UserPromptSubmit: { short: '用户输入', full: '用户输入' },
  AgentResponse: { short: '模型回复', full: '模型回复' },
  PreToolUse: { short: '工具调用前', full: '工具调用前' },
  PostToolUse: { short: '工具调用后', full: '工具调用后' },
  Notification: { short: '系统通知', full: '系统通知' },
  Stop: { short: '任务完成', full: '任务完成' },
  SubagentStop: { short: '子任务完成', full: '子任务完成' },
  Abort: { short: '用户停止', full: '用户停止' },
  PreCompact: { short: '压缩前', full: '上下文压缩前' }
};

export function getEventTypeLabel(eventType: string, mode: 'short' | 'full' = 'short'): string {
  const label = EVENT_TYPE_LABELS[eventType];
  if (!label) return eventType;
  return mode === 'full' ? label.full : label.short;
}


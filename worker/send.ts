/** "Send to terminal": which terminal gets the image, what gets typed, and which temp files go.
 *  Pure, so it tests anywhere. The worker does the host calls. */

export type AgentState = 'working' | 'blocked' | 'waiting' | 'done'
export type AgentInfo = {
  terminalId: string | null
  title: string | null
  agent: string | null
  state: AgentState
  stateStartedAt: number
}
export type TerminalInfo = { id: string; title?: string }

/** One row of the picker, and what the Send button names. */
export type SendTarget = {
  terminalId: string
  kind: 'agent' | 'terminal'
  /** "Claude", "Codex", or "Terminal". */
  name: string
  title: string
  state?: AgentState
  /** Newest activity, agents only; sorts the list. */
  activeAt?: number
}

/** What `send.targets` answers. `workspace` is null when none is focused. */
export type SendTargets = {
  workspace: { id: string; name: string } | null
  targets: SendTarget[]
  defaultId: string | null
  /** The workspace lives on another host, so a path on this machine may not resolve there. */
  remote: boolean
}

const AGENT_NAMES: Record<string, string> = {
  claude: 'Claude',
  'claude-code': 'Claude',
  codex: 'Codex',
  gemini: 'Gemini',
  opencode: 'OpenCode',
  cursor: 'Cursor',
  aider: 'Aider'
}

export function agentName(agent: string | null): string {
  if (!agent) {
    return 'Agent'
  }
  return AGENT_NAMES[agent.toLowerCase()] ?? agent.charAt(0).toUpperCase() + agent.slice(1)
}

/** Agent terminals first (most recent activity first), then the workspace's other terminals. */
export function buildTargets(agents: readonly AgentInfo[], terminals: readonly TerminalInfo[]): SendTarget[] {
  const titles = new Map(terminals.map((t) => [t.id, t.title]))
  const seen = new Set<string>()
  const out: SendTarget[] = []
  const sorted = agents
    .filter((a): a is AgentInfo & { terminalId: string } => typeof a.terminalId === 'string')
    .sort((a, b) => b.stateStartedAt - a.stateStartedAt)
  for (const a of sorted) {
    if (seen.has(a.terminalId)) {
      continue
    }
    seen.add(a.terminalId)
    out.push({
      terminalId: a.terminalId,
      kind: 'agent',
      name: agentName(a.agent),
      title: titles.get(a.terminalId) || a.title || 'terminal',
      state: a.state,
      activeAt: a.stateStartedAt
    })
  }
  for (const t of terminals) {
    if (!seen.has(t.id)) {
      seen.add(t.id)
      out.push({ terminalId: t.id, kind: 'terminal', name: 'Terminal', title: t.title || 'terminal' })
    }
  }
  return out
}

/** The terminal picked last, if it still exists; else the most recently active agent; else
 *  none, and the editor opens the picker. `targets` must come from `buildTargets`. */
export function pickTarget(saved: string | null, targets: readonly SendTarget[]): string | null {
  if (saved && targets.some((t) => t.terminalId === saved)) {
    return saved
  }
  return targets.find((t) => t.kind === 'agent')?.terminalId ?? null
}

/** The path as typed into a prompt: quoted when it holds a space or a shell character, so the
 *  agent reads it as one path. Windows paths can't contain `"`; elsewhere it is escaped. */
export function quotePath(path: string): string {
  if (!/[\s"'`$&|;()<>*?!#]/.test(path)) {
    return path
  }
  const windows = /^[A-Za-z]:\\/.test(path) || path.startsWith('\\\\')
  return windows ? `"${path}"` : `"${path.replace(/["\\$`]/g, '\\$&')}"`
}

/** Send files are kept 24 hours, at most 50: the agent may read them minutes later. Copy files
 *  (any other `.png`) keep the newest 5. Returns the names to delete. */
export function filesToPrune(
  files: readonly { name: string; mtimeMs: number }[],
  now: number,
  limits = { sendMax: 50, sendAgeMs: 24 * 60 * 60 * 1000, copyMax: 5 }
): string[] {
  const png = files.filter((f) => f.name.endsWith('.png')).sort((a, b) => b.mtimeMs - a.mtimeMs)
  const sends = png.filter((f) => f.name.startsWith('send-'))
  const copies = png.filter((f) => !f.name.startsWith('send-'))
  return [
    ...sends.filter((f, i) => i >= limits.sendMax || now - f.mtimeMs > limits.sendAgeMs),
    ...copies.slice(limits.copyMax)
  ].map((f) => f.name)
}

/** The storage key holding a workspace's last pick. */
export const savedTargetKey = (workspaceId: string) => `send.target.${workspaceId}`

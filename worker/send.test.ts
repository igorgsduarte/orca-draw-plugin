import { assert, test } from 'orca/testing'
import { agentName, buildTargets, filesToPrune, pickTarget, quotePath, type AgentInfo } from './send'

const agent = (terminalId: string | null, at: number, agent = 'claude'): AgentInfo => ({
  terminalId,
  title: `session ${terminalId}`,
  agent,
  state: 'waiting',
  stateStartedAt: at
})
const terminals = [
  { id: 't1', title: 'main' },
  { id: 't2', title: 'server' },
  { id: 't3', title: 'review' }
]

test('agent terminals come first, most recent first, then the other terminals', () => {
  const targets = buildTargets([agent('t3', 100, 'codex'), agent('t1', 200), agent(null, 300)], terminals)
  assert.deepEqual(
    targets.map((t) => [t.terminalId, t.kind, t.name, t.title]),
    [
      ['t1', 'agent', 'Claude', 'main'],
      ['t3', 'agent', 'Codex', 'review'],
      ['t2', 'terminal', 'Terminal', 'server']
    ]
  )
})

test('an agent outside the terminal list still gets a title', () => {
  const [t] = buildTargets([agent('tx', 1)], [])
  assert.equal(t.title, 'session tx')
})

test('target: the saved pick, then the most recent agent, then none', () => {
  const targets = buildTargets([agent('t3', 100), agent('t1', 200)], terminals)
  assert.equal(pickTarget('t2', targets), 't2')
  assert.equal(pickTarget('gone', targets), 't1')
  assert.equal(pickTarget(null, targets), 't1')
  assert.equal(pickTarget(null, buildTargets([], terminals)), null)
  assert.equal(pickTarget('t2', buildTargets([], terminals)), 't2')
})

test('agent names', () => {
  assert.equal(agentName('claude'), 'Claude')
  assert.equal(agentName('newbot'), 'Newbot')
  assert.equal(agentName(null), 'Agent')
})

test('paths are quoted only when needed', () => {
  assert.equal(quotePath('C:\\Temp\\orca-image-canvas\\send-1.png'), 'C:\\Temp\\orca-image-canvas\\send-1.png')
  assert.equal(quotePath('C:\\Users\\Jo Smith\\send-1.png'), '"C:\\Users\\Jo Smith\\send-1.png"')
  assert.equal(quotePath('/tmp/send-1.png'), '/tmp/send-1.png')
  assert.equal(quotePath('/tmp/my dir/a"b$.png'), '"/tmp/my dir/a\\"b\\$.png"')
})

test('pruning: sends kept 24 h and at most 50, copies the newest 5', () => {
  const now = 100 * 3_600_000
  const files = [
    ...Array.from({ length: 52 }, (_, i) => ({ name: `send-${i}.png`, mtimeMs: now - i * 1000 })),
    { name: 'send-old.png', mtimeMs: now - 25 * 3_600_000 },
    ...Array.from({ length: 7 }, (_, i) => ({ name: `c${i}.png`, mtimeMs: now - i })),
    { name: 'notes.txt', mtimeMs: 0 }
  ]
  const gone = filesToPrune(files, now).sort()
  assert.deepEqual(gone, ['c5.png', 'c6.png', 'send-50.png', 'send-51.png', 'send-old.png'])
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { syncEdsTasks, targetRRule } from './sync.js'

function createLogger() {
  const logs = []
  return {
    logs,
    info: (message) => logs.push(['info', message]),
    warn: (message) => logs.push(['warn', message]),
  }
}

function createSchedule(tasks) {
  const edits = []
  const runs = []
  return {
    edits,
    runs,
    async catalog() {
      return tasks
    },
    async edit(request) {
      edits.push(request)
      const task = tasks.find((item) => item.id === request.id)
      return {
        ...task,
        kind: 'rrule',
        rrule: request.patch.timing.rrule,
        updatedAt: '2026-12-20T08:00:00.000Z',
      }
    },
    async run(request) {
      runs.push(request)
      const task = tasks.find((item) => item.id === request.id)
      return {
        ...task,
        lastDelivery: {
          scheduledAt: '2026-12-20T08:00:00.000Z',
          deliveredAt: '2026-12-20T08:00:00.000Z',
          messageId: 'msg-test',
          targetSessionId: 'session-test',
        },
      }
    },
  }
}

const OLD_RRULE = 'DTSTART;TZID=Asia/Shanghai:20991231T235900\nRRULE:FREQ=YEARLY'

test('target rrule anchors at 2099-01-01 00:00 in the configured zone', () => {
  assert.equal(
    targetRRule('Asia/Shanghai'),
    'DTSTART;TZID=Asia/Shanghai:20990101T000000\nRRULE:FREQ=YEARLY',
  )
})

test('edits an [EDS] task already ran today and does not run it again', async () => {
  const task = {
    id: 'task-1',
    kind: 'rrule',
    title: '[EDS] 检查更新',
    status: 'active',
    rrule: OLD_RRULE,
    updatedAt: '2026-12-20T01:00:00.000Z',
    lastDelivery: { deliveredAt: '2026-12-20T08:13:56.219Z' },
  }
  const schedule = createSchedule([task])
  const logger = createLogger()
  const results = await syncEdsTasks(schedule, logger, {}, new Date('2026-12-20T09:00:00.000Z'))

  assert.equal(schedule.edits.length, 1)
  assert.equal(schedule.edits[0].patch.timing.rrule, targetRRule('Asia/Shanghai'))
  assert.equal(schedule.edits[0].expectedUpdatedAt, '2026-12-20T01:00:00.000Z')
  assert.equal(schedule.runs.length, 0)
  assert.deepEqual(results, [{ id: 'task-1', action: 'already-ran' }])
})

test('runs an [EDS] task that has not run today', async () => {
  const task = {
    id: 'task-2',
    kind: 'rrule',
    title: '[EDS] 每日任务',
    status: 'active',
    rrule: OLD_RRULE,
    updatedAt: '2026-12-19T01:00:00.000Z',
    lastDelivery: { deliveredAt: '2026-12-19T08:00:00.000Z' },
  }
  const schedule = createSchedule([task])
  const logger = createLogger()
  const results = await syncEdsTasks(schedule, logger, {}, new Date('2026-12-20T09:00:00.000Z'))

  assert.equal(schedule.edits.length, 1)
  assert.equal(schedule.runs.length, 1)
  assert.deepEqual(schedule.runs[0], { id: 'task-2' })
  assert.deepEqual(results, [{ id: 'task-2', action: 'ran' }])
})

test('does not edit when timing already targets 2099-01-01 00:00', async () => {
  const task = {
    id: 'task-3',
    kind: 'rrule',
    title: '[EDS] 已迁移任务',
    status: 'active',
    rrule: targetRRule('Asia/Shanghai'),
    updatedAt: '2026-12-20T01:00:00.000Z',
  }
  const schedule = createSchedule([task])
  const logger = createLogger()
  const results = await syncEdsTasks(schedule, logger, {}, new Date('2026-12-20T09:00:00.000Z'))

  assert.equal(schedule.edits.length, 0)
  assert.equal(schedule.runs.length, 1)
  assert.deepEqual(results, [{ id: 'task-3', action: 'ran' }])
})

test('uses local date in the configured time zone for lastDelivery', async () => {
  const task = {
    id: 'task-4',
    kind: 'rrule',
    title: '[EDS] 跨时区任务',
    status: 'active',
    rrule: targetRRule('Asia/Shanghai'),
    lastDelivery: { deliveredAt: '2026-12-19T16:30:00.000Z' },
  }
  const schedule = createSchedule([task])
  const logger = createLogger()
  const results = await syncEdsTasks(schedule, logger, {}, new Date('2026-12-20T01:00:00.000Z'))

  assert.equal(schedule.runs.length, 0)
  assert.deepEqual(results, [{ id: 'task-4', action: 'already-ran' }])
})

test('skips paused [EDS] tasks and unrelated titles', async () => {
  const tasks = [
    {
      id: 'task-5',
      kind: 'rrule',
      title: '[EDS] 已暂停任务',
      status: 'paused',
      rrule: OLD_RRULE,
    },
    {
      id: 'task-6',
      kind: 'rrule',
      title: '普通任务',
      status: 'active',
      rrule: OLD_RRULE,
    },
  ]
  const schedule = createSchedule(tasks)
  const logger = createLogger()
  const results = await syncEdsTasks(schedule, logger, {}, new Date('2026-12-20T09:00:00.000Z'))

  assert.equal(schedule.edits.length, 0)
  assert.equal(schedule.runs.length, 0)
  assert.deepEqual(results, [{ id: 'task-5', action: 'skipped', reason: 'status:paused' }])
})

test('continues processing other tasks when one task fails', async () => {
  const tasks = [
    {
      id: 'task-7',
      kind: 'rrule',
      title: '[EDS] 会失败的任务',
      status: 'active',
      rrule: OLD_RRULE,
    },
    {
      id: 'task-8',
      kind: 'rrule',
      title: '[EDS] 正常任务',
      status: 'active',
      rrule: targetRRule('Asia/Shanghai'),
    },
  ]
  const edits = []
  const runs = []
  const schedule = {
    async catalog() {
      return tasks
    },
    async edit(request) {
      edits.push(request)
      throw new Error('edit boom')
    },
    async run(request) {
      runs.push(request)
      return { ...tasks[1], lastDelivery: { deliveredAt: '2026-12-20T08:00:00.000Z' } }
    },
  }
  const logger = createLogger()
  const results = await syncEdsTasks(schedule, logger, {}, new Date('2026-12-20T09:00:00.000Z'))

  assert.equal(edits.length, 1)
  assert.equal(runs.length, 1)
  assert.deepEqual(results, [
    { id: 'task-7', action: 'error', reason: 'edit boom' },
    { id: 'task-8', action: 'ran' },
  ])
})

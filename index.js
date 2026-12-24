import { appendFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { syncEdsTasks } from './sync.js'

export const inject = ['schedule']
export const name = 'dsh-daily-eds-tool'

const INITIAL_DELAY_MS = 5000
const RETRY_DELAYS_MS = [10000, 30000, 60000, 120000]
const FAILED_ACTIONS = new Set(['edit-failed', 'run-failed', 'error'])

function errorMessage(error) {
  return error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
}

async function appendLog(line) {
  try {
    await appendFile(join(homedir(), '.dsh', 'logs', 'eds-cron-tool.log'), `${new Date().toISOString()} ${line}\n`, 'utf8')
  } catch {
    // 日志写入失败不影响调度
  }
}

export function apply(ctx, config = {}) {
  ctx.effect(() => {
    let cancelled = false
    const timers = new Set()
    const wait = (ms) => new Promise((resolve) => {
      const timer = setTimeout(() => {
        timers.delete(timer)
        resolve()
      }, ms)
      timers.add(timer)
    })
    const run = async () => {
      const attempts = RETRY_DELAYS_MS.length + 1
      for (let attempt = 1; attempt <= attempts && !cancelled; attempt++) {
        try {
          const results = await syncEdsTasks(ctx.schedule, ctx.logger, config)
          const failed = results.filter((result) => FAILED_ACTIONS.has(result.action))
          if (failed.length === 0) {
            if (results.length === 0) ctx.logger.info('daily-eds: no matching tasks')
            return
          }
          const summary = failed.map((result) => `${result.id}:${result.action}${result.reason ? `:${result.reason}` : ''}`).join(', ')
          ctx.logger.warn(`daily-eds: attempt ${attempt}/${attempts} incomplete: ${summary}`)
          await appendLog(`attempt ${attempt}/${attempts} incomplete: ${summary}`)
        } catch (error) {
          const message = errorMessage(error)
          ctx.logger.warn(`daily-eds: attempt ${attempt}/${attempts} failed: ${message}`)
          await appendLog(`attempt ${attempt}/${attempts} failed: ${message}`)
        }
        if (attempt < attempts && !cancelled) await wait(RETRY_DELAYS_MS[attempt - 1])
      }
    }
    const initial = setTimeout(() => {
      timers.delete(initial)
      void run()
    }, INITIAL_DELAY_MS)
    timers.add(initial)
    return () => {
      cancelled = true
      for (const timer of timers) clearTimeout(timer)
      timers.clear()
    }
  }, 'dsh-daily-eds-tool.sync')
}

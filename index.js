import { syncEdsTasks } from './sync.js'

export const inject = ['schedule']
export const name = 'dsh-daily-eds-tool'

export function apply(ctx, config = {}) {
  ctx.effect(() => {
    const run = async () => {
      try {
        const results = await syncEdsTasks(ctx.schedule, ctx.logger, config)
        if (results.length === 0) ctx.logger.info('daily-eds: no matching tasks')
      } catch (error) {
        const message = error && typeof error === 'object' && 'message' in error ? error.message : String(error)
        ctx.logger.warn(`daily-eds: startup sync failed: ${String(message)}`)
      }
    }
    void run()
  }, 'dsh-daily-eds-tool.sync')
}

export const DEFAULT_TIME_ZONE = 'Asia/Shanghai'
export const DEFAULT_TITLE_PREFIX = '[EDS]'
export const FAR_FUTURE_LOCAL_DATETIME = '20990101T000000'

export function localDate(timeZone, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (type) => parts.find((part) => part.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function targetRRule(timeZone = DEFAULT_TIME_ZONE) {
  return `DTSTART;TZID=${timeZone}:${FAR_FUTURE_LOCAL_DATETIME}\nRRULE:FREQ=YEARLY`
}

export function isTargetTiming(task, rrule) {
  return task?.kind === 'rrule' && typeof task.rrule === 'string' && task.rrule === rrule
}

export function ranOnLocalDate(task, timeZone, date = new Date()) {
  const deliveredAt = task?.lastDelivery?.deliveredAt
  if (typeof deliveredAt !== 'string' || deliveredAt.length === 0) return false
  const delivered = new Date(deliveredAt)
  if (Number.isNaN(delivered.getTime())) return false
  return localDate(timeZone, delivered) === localDate(timeZone, date)
}

function errorMessage(error) {
  if (error && typeof error === 'object' && 'message' in error) return String(error.message)
  return String(error)
}

export async function syncEdsTasks(schedule, logger, config = {}, now = new Date()) {
  const titlePrefix = typeof config.titlePrefix === 'string' && config.titlePrefix.length > 0
    ? config.titlePrefix
    : DEFAULT_TITLE_PREFIX
  const timeZone = typeof config.timeZone === 'string' && config.timeZone.length > 0
    ? config.timeZone
    : DEFAULT_TIME_ZONE
  const rrule = targetRRule(timeZone)
  const today = localDate(timeZone, now)
  const tasks = await schedule.catalog()
  const results = []

  for (const task of tasks) {
    if (typeof task?.title !== 'string' || !task.title.startsWith(titlePrefix)) continue
    try {
      if (task.status !== 'active') {
        logger.info(`daily-eds: skip ${task.id} (${task.title}) status=${task.status}`)
        results.push({ id: task.id, action: 'skipped', reason: `status:${task.status}` })
        continue
      }

      let current = task
      if (!isTargetTiming(current, rrule)) {
        const editResult = await schedule.edit({
          id: current.id,
          action: 'update',
          patch: { timing: { kind: 'rrule', rrule } },
          ...(typeof current.updatedAt === 'string' ? { expectedUpdatedAt: current.updatedAt } : {}),
        })
        if (editResult && typeof editResult === 'object' && 'code' in editResult) {
          logger.warn(`daily-eds: edit failed for ${current.id} (${current.title}): ${String(editResult.code)}`)
          results.push({ id: current.id, action: 'edit-failed', reason: String(editResult.code) })
          continue
        }
        current = editResult
        logger.info(`daily-eds: set ${current.id} (${current.title}) schedule to 2099-01-01 00:00 (${timeZone})`)
      }

      if (ranOnLocalDate(current, timeZone, now)) {
        logger.info(`daily-eds: skip run for ${current.id} (${current.title}), already ran on ${today}`)
        results.push({ id: current.id, action: 'already-ran' })
        continue
      }

      const runResult = await schedule.run({ id: current.id })
      if (runResult && typeof runResult === 'object' && 'code' in runResult) {
        logger.warn(`daily-eds: run rejected for ${current.id} (${current.title}): ${String(runResult.code)}`)
        results.push({ id: current.id, action: 'run-failed', reason: String(runResult.code) })
        continue
      }
      logger.info(`daily-eds: ran ${current.id} (${current.title}) for ${today}`)
      results.push({ id: current.id, action: 'ran' })
    } catch (error) {
      const message = errorMessage(error)
      logger.warn(`daily-eds: task ${task.id} failed: ${message}`)
      results.push({ id: task.id, action: 'error', reason: message })
    }
  }

  return results
}

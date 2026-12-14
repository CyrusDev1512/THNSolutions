// How often Copilot may be asked: everybody shares one access code and one free allowance of Workers AI a day, so one
// open tab must not be able to use it up. Two counters in the `state` table, each one row that starts again when its
// minute or its day (UTC, as the allowance) is over: one write a question.

export const ASK_PER_MINUTE = 10, ASK_PER_DAY = 200
/** ?1 the row, ?2 the minute or day it counts: adds one and gives back "<period>|<count>". */
export const BUMP = `INSERT INTO state VALUES (?1, ?2 || '|1') ON CONFLICT (key) DO UPDATE SET value = CASE WHEN substr(value, 1, length(?2)) = ?2
  THEN ?2 || '|' || (CAST(substr(value, length(?2) + 2) AS INTEGER) + 1) ELSE ?2 || '|1' END RETURNING value`
export const countOf = (value: unknown) => Number(String(value ?? '').split('|')[1]) || 0
/** Which limit a question is over, if any. */
export const over = (minute: number, day: number): 'minute' | 'day' | null => day > ASK_PER_DAY ? 'day' : minute > ASK_PER_MINUTE ? 'minute' : null

import { Effect } from "effect";
import { executeSql } from "./db";

export class QueueError {
  readonly _tag = "QueueError";
  constructor(readonly cause: unknown) {}
}

export const enqueue = (queue: string, payload: unknown, runAt?: Date) =>
  Effect.gen(function* () {
    const result = yield* executeSql(
      `INSERT INTO jobs (queue,payload,run_at)
        VALUES ($1,$2, COALESCE($3,now()))
        RETURNING id`,
      [queue, JSON.stringify(payload), runAt ?? null],
    );
    if (result.rows.length === 0) {
      return yield* Effect.fail(new QueueError("No job was inserted"));
    }
    return result.rows[0].id;
  });

export const fetch = (queue: string, limit = 1) =>
  Effect.gen(function* () {
    const result = yield* executeSql(
      `WITH next AS (
      SELECT id
      FROM jobs
      WHERE queue = $1
        AND status < 'active'
        AND run_at < now()
      ORDER BY created_at, id
      LIMIT $2
      FOR UPDATE SKIP LOCKED
    )
    UPDATE jobs SET
      status = 'active',
      started_on = now()
    FROM next
    WHERE jobs.id = next.id
    RETURNING jobs.*`,
      [queue, limit],
    );
    return result.rows;
  });

export const complete = (id: string, output?: unknown) =>
  Effect.gen(function* () {
    yield* executeSql(
      `UPDATE jobs SET
      status = 'completed',
      updated_at = now()
    WHERE id = $1`,
      [id],
    );
  });

export const fail = (id: string, error: string) =>
  Effect.gen(function* () {
    yield* executeSql(
      `UPDATE jobs SET
      status = CASE 
        WHEN retry_count < max_retry THEN 'retry'::job_state
        ELSE 'failed'::job_state
      END,
      retry_count = retry_count + 1,
      error_message = $2,
      run_at = CASE
        WHEN retry_count < max_retry THEN now() + interval '30 seconds'
        ELSE run_at
      END,
      updated_at = now()
    WHERE id = $1`,
      [id, error],
    );
  });

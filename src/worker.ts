import { Effect, Schedule } from "effect";
import { fetch, complete, fail } from "./queue";

type JobHandler = (payload: unknown) => Effect.Effect<void, Error, never>;

const handlers: Record<string, JobHandler> = {};

export function register(queue: string, handler: JobHandler) {
  handlers[queue] = handler;
}

export const processQueue = (queue: string) =>
  Effect.gen(function* () {
    const jobs = yield* fetch(queue);
    for (const job of jobs) {
      const handler = handlers[job.queue];
      if (!handler) {
        yield* fail(job.id, `No handler registered for queue: ${job.queue}`);
        continue;
      }
      yield* handler(job.payload).pipe(
        Effect.tap(() =>
          complete(job.id).pipe(
            Effect.andThen(Effect.log(`✓ Job ${job.id} completed`)),
          ),
        ),
        Effect.catchAll((error) =>
          fail(job.id, String(error.cause)).pipe(
            Effect.andThen(
              Effect.log(`✗ Job ${job.id} failed: ${error.cause}`),
            ),
          ),
        ),
      );
    }
  });

export const start = (queue: string, intervalMs = 2000) =>
  Effect.gen(function* () {
    yield* Effect.log(`Worker started on queue: ${queue}`);

    yield* Effect.repeat(processQueue(queue), Schedule.spaced(intervalMs));
  });

import { fetch, complete, fail } from "./queue";

type JobHandler = (payload: unknown) => Promise<void>;

const handlers: Record<string, JobHandler> = {};

export function register(queue: string, handler: JobHandler) {
  handlers[queue] = handler;
}

export async function processQueue(queue: string) {
  const jobs = await fetch(queue);

  for (const job of jobs) {
    const handler = handlers[job.queue];

    if (!handler) {
      await fail(job.id, `No handler registered for queue: ${job.queue}`);
      continue;
    }

    try {
      await handler(job.payload);
      await complete(job.id);
      console.log(`✓ Job ${job.id} completed`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await fail(job.id, message);
      console.log(`✗ Job ${job.id} failed: ${message}`);
    }
  }
}

export async function start(queue: string, intervalMs = 2000) {
  console.log(`Worker started on queue: ${queue}`);

  const loop = async () => {
    await processQueue(queue);
    setTimeout(loop, intervalMs);
  };

  loop();
}

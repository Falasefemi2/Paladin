# Paladin

A minimal, production-ready job queue built on PostgreSQL. No Redis, no RabbitMQ — just your existing Postgres database.

## How it works

Paladin uses a single `jobs` table in PostgreSQL to store and manage background work. Workers claim jobs atomically using `SELECT FOR UPDATE SKIP LOCKED`, which prevents two workers from ever processing the same job simultaneously.

## Stack

- Bun
- PostgreSQL
- TypeScript

## Project Structure

```
paladin/
  src/
    db.ts        connection and query execution
    schema.ts    database migrations
    queue.ts     enqueue, fetch, complete, fail
    worker.ts    job processing loop
  index.ts       entry point
  .env
```

## Setup

1. Create a PostgreSQL database

```sql
CREATE DATABASE paladin;
```

2. Add a `.env` file in the project root

```
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/paladin
```

3. Install dependencies

```bash
bun install
```

4. Run the project

```bash
bun run index.ts
```

The migration runs automatically on startup and creates the `jobs` table and required indexes if they do not exist.

## Usage

### Registering a handler

A handler is a function that receives the job payload and does the actual work. Register one per queue name.

```typescript
import { register } from "./src/worker";

register("email", async (payload) => {
  console.log("Sending email to:", payload);
});
```

### Enqueueing a job

```typescript
import { enqueue } from "./src/queue";

const id = await enqueue("email", {
  to: "user@example.com",
  subject: "Welcome",
});
```

You can also schedule a job to run at a future time:

```typescript
const runAt = new Date(Date.now() + 60_000); // 1 minute from now
await enqueue("email", { to: "user@example.com" }, runAt);
```

### Starting a worker

```typescript
import { start } from "./src/worker";

start("email"); // polls every 2 seconds by default
start("email", 5000); // poll every 5 seconds
```

## Job States

Jobs move through the following states:

```
created -> active -> completed
                  -> failed

created -> active -> retry -> active -> failed (after max retries)
```

| State     | Meaning                              |
| --------- | ------------------------------------ |
| created   | Job is waiting to be picked up       |
| active    | Job is currently being processed     |
| retry     | Job failed but has retries remaining |
| completed | Job finished successfully            |
| cancelled | Job was manually cancelled           |
| failed    | Job exhausted all retries            |

## Retry Behavior

When a job fails, Paladin checks `retry_count` against `max_retry`. If retries remain, the job is moved to `retry` state and rescheduled 30 seconds later. After exhausting all retries, the job is marked `failed` and the error message is stored.

Default `max_retry` is 3. You can extend `enqueue` to accept a custom value per job.

## Key Design Decisions

**Why PostgreSQL as a queue?**
Using Postgres means no additional infrastructure. Jobs are durable, transactional, and visible alongside your application data.

**Why `FOR UPDATE SKIP LOCKED`?**
This Postgres feature allows multiple workers to fetch jobs concurrently without collisions. Each worker locks the rows it claims and skips any rows already locked by another worker.

**Why a partial index?**
The fetch index only covers jobs where `status < 'active'`. Completed and failed jobs are excluded from the index entirely, keeping it small and fast regardless of how many historical jobs accumulate.

## What is not included

Paladin is intentionally minimal. The following are good next steps if you want to extend it:

- Recurring/cron jobs
- Dead letter queue
- Graceful shutdown
- Priority queues
- Job cancellation
- Dashboard or monitoring

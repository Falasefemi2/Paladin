import { Context, Effect, Layer } from "effect";
import { Pool } from "pg";

class DatabaseError {
  readonly _tag = "DatabaseError";
  constructor(readonly cause: unknown) {}
}

class Database extends Context.Tag("Database")<Database, Pool>() {}

export const DatabaseLive = Layer.succeed(
  Database,
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    connectionTimeoutMillis: 10000,
  }),
);

export const executeSql = (text: string, values?: unknown[]) =>
  Effect.gen(function* () {
    const pool = yield* Database;
    return yield* Effect.tryPromise({
      try: () => pool.query(text, values),
      catch: (err) => new DatabaseError(err),
    });
  });

export const close = () =>
  Effect.gen(function* () {
    const pool = yield* Database;
    yield* Effect.tryPromise({
      try: () => pool.end(),
      catch: (err) => new DatabaseError(err),
    });
  });

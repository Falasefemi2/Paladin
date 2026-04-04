import { migrate } from "./src/schema";
import { enqueue } from "./src/queue";
import { register, start } from "./src/worker";
import { Effect } from "effect";
import { DatabaseLive } from "./src/db";

const main = () =>
  Effect.gen(function* () {
    yield* migrate;

    register("email", (payload) =>
      Effect.gen(function* () {
        yield* Effect.log(`Sending email to: ${JSON.stringify(payload)}`);
      }),
    );

    const id = yield* enqueue("email", {
      to: "davidfalase228@gmail.com",
      subject: "Hello artist",
    });
    yield* Effect.log(`Enqueued job: ${id}`);
    yield* start("email");
  });

Effect.runPromise(main().pipe(Effect.provide(DatabaseLive)));

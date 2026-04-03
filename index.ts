import { migrate } from "./src/schema";
import { enqueue } from "./src/queue";
import { register, start } from "./src/worker";

async function main() {
  await migrate();

  // register a handler for the "email" queue
  register("email", async (payload) => {
    console.log("Sending email to:", payload);
    // simulate work
    await new Promise((r) => setTimeout(r, 500));
  });

  // enqueue a test job
  const id = await enqueue("email", {
    to: "test@example.com",
    subject: "Hello from Paladin",
  });
  console.log("Enqueued job:", id);

  // start the worker
  start("email");
}

main();


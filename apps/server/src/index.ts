import { listen } from "./server.ts";

process.umask(0o077);
const server = await listen();
console.log("Vela 已启动", server.url);
let closing = false;
async function stop() {
  if (closing) return;
  closing = true;
  await server.close();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

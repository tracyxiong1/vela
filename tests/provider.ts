import { createServer } from "node:http";
import { once } from "node:events";
import type { AddressInfo } from "node:net";

/** Local streaming fixture. The TypeScript SDK and the dsh process are real. */
export async function provider(...answers: (string | null)[]) {
  let disconnected = false;
  const calls: Array<{
    tools?: unknown[];
    messages: unknown[];
    model: string;
  }> = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const data = JSON.parse(body);
    calls.push(data);
    const text = answers[calls.length - 1];
    if (text === null) {
      res.on("close", () => {
        disconnected = true;
      });
      return;
    }
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const send = (type: string, params: object = {}) =>
      res.write(
        "event: " +
          type +
          "\ndata: " +
          JSON.stringify({ type, ...params }) +
          "\n\n",
      );
    send("message_start", {
      message: {
        id: "msg_test",
        type: "message",
        role: "assistant",
        model: data.model,
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 0 },
      },
    });
    send("content_block_start", {
      index: 0,
      content_block: { type: "text", text: "" },
    });
    send("content_block_delta", {
      index: 0,
      delta: { type: "text_delta", text },
    });
    send("content_block_stop", { index: 0 });
    send("message_delta", {
      delta: { stop_reason: "end_turn", stop_sequence: null },
      usage: { output_tokens: 5 },
    });
    send("message_stop");
    res.end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    calls,
    url: "http://127.0.0.1:" + (server.address() as AddressInfo).port,
    disconnected: () => disconnected,
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}

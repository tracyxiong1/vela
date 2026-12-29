"""An offline model endpoint. The SDK, CLI subprocess and JSON-RPC are real."""

import json
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread


@contextmanager
def provider(*answers):
    requests = []

    class Messages(BaseHTTPRequestHandler):
        def do_POST(self):
            data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            requests.append(data)
            answer = answers[min(len(requests) - 1, len(answers) - 1)]
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()

            def send(kind, **fields):
                payload = json.dumps(dict(type=kind, **fields))
                self.wfile.write(f"event: {kind}\ndata: {payload}\n\n".encode())

            send(
                "message_start",
                message=dict(
                    id="msg_test",
                    type="message",
                    role="assistant",
                    model=data["model"],
                    content=[],
                    stop_reason=None,
                    stop_sequence=None,
                    usage=dict(input_tokens=10, output_tokens=0),
                ),
            )
            send("content_block_start", index=0, content_block=dict(type="text", text=""))
            send(
                "content_block_delta",
                index=0,
                delta=dict(type="text_delta", text=answer),
            )
            send("content_block_stop", index=0)
            send(
                "message_delta",
                delta=dict(stop_reason="end_turn", stop_sequence=None),
                usage=dict(output_tokens=5),
            )
            send("message_stop")

    with ThreadingHTTPServer(("127.0.0.1", 0), Messages) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield f"http://127.0.0.1:{server.server_port}", requests
        finally:
            server.shutdown()

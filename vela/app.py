import asyncio
import fcntl
import json
import os
import secrets
from contextlib import asynccontextmanager
from importlib.util import find_spec
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from .runner import Queue
from .store import TERMINAL, Store

WEB = Path(__file__).resolve().parents[1] / "web" / "dist"


class Task(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    prompt: str = Field(min_length=1, max_length=8000)
    engine: Literal["csv", "notes", "papers", "model"]
    material: str = Field(default="", max_length=50000)
    search: bool = False


def create_app():
    key = os.getenv("VELA_KEY", "")
    root = Path(os.getenv("VELA_DATA", "data")).resolve()
    model = bool(find_spec("deepseek_harness") and os.getenv("DEEPSEEK_API_KEY"))

    @asynccontextmanager
    async def lifespan(app):
        if key and (
            len(key) < 24 or not key.isascii() or not key.isprintable() or key.strip() != key
        ):
            raise RuntimeError("VELA_KEY must be at least 24 ASCII characters")
        root.mkdir(mode=0o700, parents=True, exist_ok=True)
        with (root / "server.lock").open("w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            app.state.store = Store(root / "vela.sqlite3")
            app.state.queue = Queue(app.state.store, root)
            loop = asyncio.create_task(app.state.queue.work())
            try:
                yield
            finally:
                loop.cancel()
                await asyncio.gather(loop, return_exceptions=True)
                app.state.store.db.close()

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def headers(request: Request, call_next):
        if not key and (
            request.url.hostname not in ("localhost", "127.0.0.1", "::1")
            or not request.client
            or request.client.host not in ("localhost", "127.0.0.1", "::1")
        ):
            return Response("Set VELA_KEY for remote access", 403)
        if request.method == "POST":
            if request.headers.get("x-vela") != "1":
                return Response(status_code=403)
            if (
                int(request.headers.get("content-length", "0")) > 400000
                or "transfer-encoding" in request.headers
            ):
                return Response(status_code=413)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'"
        )
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    async def auth(request: Request):
        if key and not secrets.compare_digest(
            request.headers.get("authorization", "").encode(), f"Bearer {key}".encode()
        ):
            raise HTTPException(401, "请输入工作区访问密钥")
        return app.state.store

    def get(store, task):
        row = store.get(task)
        if not row:
            raise HTTPException(404, "任务不存在")
        return row

    @app.get("/api/tasks")
    async def listing(store=Depends(auth)):
        return {"tasks": store.listing(), "model": model, "private": bool(key)}

    @app.post("/api/tasks", status_code=201)
    async def submit(job: Task, store=Depends(auth)):
        if job.search and job.engine != "model":
            raise HTTPException(422, "仅模型任务支持额外检索")
        if job.engine == "model" and not model:
            raise HTTPException(409, "服务端未启用 DeepSeek Harness")
        if job.engine == "papers" and (job.material or len(job.prompt) > 240):
            raise HTTPException(422, "文献检索只接受 240 字以内的关键词")
        if len([t for t in store.listing() if t["status"] not in TERMINAL]) >= 32:
            raise HTTPException(429, "队列已满，请先处理已有任务")
        return {"id": store.create(job.model_dump())}

    @app.get("/api/tasks/{task}")
    async def detail(task: str, store=Depends(auth)):
        row = get(store, task)
        return {**row, "events": store.events(task, 0)}

    @app.get("/api/tasks/{task}/events")
    async def events(
        task: str,
        after: int = Query(default=0, ge=0, le=2**63 - 1),
        store=Depends(auth),
    ):
        get(store, task)

        async def stream():
            cursor = after
            ticks = 0
            while True:
                ticks += 1
                if ticks % 40 == 0:
                    yield ": keep-alive\n\n"
                rows = store.events(task, cursor)
                terminal = get(store, task)["status"] in TERMINAL
                for row in rows:
                    cursor = row["seq"]
                    yield f"id: {cursor}\ndata: {json.dumps(row)}\n\n"
                if terminal:
                    return
                await asyncio.sleep(0.3)

        return StreamingResponse(
            stream(),
            media_type="text/event-stream",
            headers={"X-Accel-Buffering": "no"},
        )

    @app.post("/api/tasks/{task}/{action}")
    async def act(task: str, action: Literal["approve", "cancel"], store=Depends(auth)):
        row = get(store, task)
        if row["status"] in TERMINAL or (action == "approve" and row["status"] != "waiting"):
            raise HTTPException(409, "任务状态已改变，请刷新")
        if action == "approve":
            store.change(task, "queued", "已授权，等待执行")
        else:
            app.state.queue.cancel(task)
        return {"status": get(store, task)["status"]}

    @app.get("/api/tasks/{task}/download")
    async def download(task: str, store=Depends(auth)):
        report = get(store, task)["report"]
        if not report:
            raise HTTPException(404, "尚无交付物")
        return Response(
            report,
            media_type="text/markdown",
            headers={"Content-Disposition": f'attachment; filename="vela-{task[:8]}.md"'},
        )

    if WEB.is_dir():
        app.mount("/", StaticFiles(directory=WEB, html=True))
    return app


app = create_app()

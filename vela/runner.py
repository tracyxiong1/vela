import asyncio
import json
import os
import signal
import sys
import tempfile
from pathlib import Path

ENGINE = Path(__file__).with_name("engine.py").resolve()


async def run(store, job, root):
    task = job["id"]
    with tempfile.TemporaryDirectory(dir=root, prefix=task + "-") as cwd:
        env = {
            "HOME": cwd,
            "TMPDIR": cwd,
            "PATH": os.environ["PATH"],
            "LANG": "C.UTF-8",
        }
        if job["engine"] == "papers" or (job["engine"] == "model" and job["search"]):
            for name in ("HTTPS_PROXY", "https_proxy", "NO_PROXY", "no_proxy", "SSL_CERT_FILE"):
                if name in os.environ:
                    env[name] = os.environ[name]
        if job["engine"] == "model":
            for name in ("DEEPSEEK_API_KEY", "DEEPSEEK_BASE_URL"):
                if name in os.environ:
                    env[name] = os.environ[name]
        process = await asyncio.create_subprocess_exec(
            sys.executable,
            "-I",
            str(ENGINE),
            cwd=cwd,
            env=env,
            start_new_session=True,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
            limit=2_000_000,
        )
        try:
            process.stdin.write(json.dumps(job).encode())
            await process.stdin.drain()
            process.stdin.close()
            result = None
            async for line in process.stdout:
                item = json.loads(line)
                if item["kind"] in {"result", "error"}:
                    result = item
                elif item["kind"] in {"tool", "plan"}:
                    store.progress(task, item["kind"], item["text"])
            if await process.wait() or not result:
                raise RuntimeError("worker exited without a result")
            if result["kind"] == "error":
                store.change(task, "failed", result["text"])
            else:
                store.change(task, "done", "已保存交付物", result["text"])
        finally:
            if process.returncode is None:
                try:
                    os.killpg(process.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                await process.wait()


class Queue:
    def __init__(self, store, root):
        self.store = store
        self.root = root
        self.active = {}

    async def work(self):
        while True:
            job = self.store.next()
            if not job:
                await asyncio.sleep(0.2)
                continue
            task = job["id"]
            self.store.change(task, "running", "已启动独立工作区")
            worker = asyncio.create_task(run(self.store, job, self.root))
            self.active[task] = worker
            try:
                async with asyncio.timeout(240):
                    await asyncio.shield(worker)
            except asyncio.CancelledError:
                if asyncio.current_task().cancelling():
                    raise
            except TimeoutError:
                self.store.change(task, "failed", "执行超过 4 分钟，已终止。")
            except Exception:
                self.store.change(task, "failed", "工作进程异常结束，请重试。")
            finally:
                worker.cancel()
                await asyncio.gather(worker, return_exceptions=True)
                self.active.pop(task, None)

    def cancel(self, task):
        if task in self.active:
            self.active[task].cancel()
        self.store.change(task, "cancelled", "已中止任务")

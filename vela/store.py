import sqlite3
import time
import uuid

PLANS = {
    "papers": ["检索 Crossref 文献", "核对 DOI 并排序", "生成文献速览"],
    "notes": ["切分原文", "提取行动项", "整理 Markdown"],
    "csv": ["解析 CSV", "统计数值字段", "生成数据报告"],
    "model": ["分析任务并制定计划", "执行计划", "交付 Markdown"],
}
TERMINAL = {"done", "failed", "cancelled"}


class Store:
    """Single event-loop writer. Each state change commits alongside its event."""

    def __init__(self, path):
        self.db = sqlite3.connect(path)
        self.db.row_factory = sqlite3.Row
        self.db.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS tasks(
                id TEXT PRIMARY KEY, prompt TEXT, material TEXT, engine TEXT,
                search INTEGER, status TEXT, created REAL, report TEXT);
            CREATE TABLE IF NOT EXISTS events(
                seq INTEGER PRIMARY KEY, task TEXT, kind TEXT, text TEXT, at REAL);
            CREATE INDEX IF NOT EXISTS history ON events(task,seq);
        """)
        for row in self.db.execute("SELECT id FROM tasks WHERE status='running'").fetchall():
            self.change(
                row[0], "failed", "服务在执行时重启，为避免重复调用，请确认后重新提交。"
            )

    def create(self, job):
        task = uuid.uuid4().hex
        status = "waiting" if job["engine"] in ("papers", "model") else "queued"
        with self.db:
            self.db.execute(
                "INSERT INTO tasks VALUES(?,?,?,?,?,?,?,NULL)",
                (
                    task,
                    job["prompt"],
                    job["material"],
                    job["engine"],
                    job["search"],
                    status,
                    time.time(),
                ),
            )
            self.event(task, "plan", " → ".join(PLANS[job["engine"]]))
            self.event(task, status, "等待授权" if status == "waiting" else "已加入后台队列")
        return task

    def event(self, task, kind, text):
        self.db.execute(
            "INSERT INTO events(task,kind,text,at) VALUES(?,?,?,?)",
            (task, kind, text, time.time()),
        )

    def progress(self, task, kind, text):
        with self.db:
            self.event(task, kind, text)

    def change(self, task, status, message, report=None):
        with self.db:
            self.db.execute(
                "UPDATE tasks SET status=?,report=? WHERE id=?", (status, report, task)
            )
            self.event(task, status, message)

    def get(self, task):
        row = self.db.execute("SELECT * FROM tasks WHERE id=?", (task,)).fetchone()
        return dict(row) if row else None

    def listing(self):
        return [
            dict(r)
            for r in self.db.execute(
                "SELECT id,substr(prompt,1,90) AS prompt,engine,status,created FROM tasks ORDER BY created DESC"
            )
        ]

    def next(self):
        row = self.db.execute(
            "SELECT * FROM tasks WHERE status='queued' ORDER BY created LIMIT 1"
        ).fetchone()
        return dict(row) if row else None

    def events(self, task, after):
        return [
            dict(r)
            for r in self.db.execute(
                "SELECT seq,kind,text,at FROM events WHERE task=? AND seq>? ORDER BY seq",
                (task, after),
            )
        ]

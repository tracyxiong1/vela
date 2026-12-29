import time

import pytest
from fastapi.testclient import TestClient

from vela.app import create_app
from vela.store import Store

from .provider import provider


@pytest.fixture(autouse=True)
def workspace(tmp_path, monkeypatch):
    monkeypatch.setenv("VELA_DATA", str(tmp_path))
    for name in ["DEEPSEEK_API_KEY", "DEEPSEEK_BASE_URL", "VELA_KEY"]:
        monkeypatch.delenv(name, raising=False)


def client():
    return TestClient(
        create_app(),
        base_url="http://localhost",
        client=("127.0.0.1", 50000),
        headers={"x-vela": "1"},
    )


def post(c, engine="notes", prompt="下周需要开会。", **fields):
    r = c.post("/api/tasks", json=dict(prompt=prompt, engine=engine, **fields))
    assert r.status_code == 201, r.text
    return "/api/tasks/" + r.json()["id"]


def wait(c, url, expect="done"):
    for _ in range(250):
        r = c.get(url).json()
        if r["status"] in ["done", "failed", "cancelled"]:
            assert r["status"] == expect, r
            return r
        time.sleep(0.1)
    pytest.fail("worker timeout")


def test_task_replay_download_and_restart():
    with client() as c:
        url = post(c, "csv", "统计", material="城市,订单\n苏州,12\n杭州,16")
        r = wait(c, url)
        assert "14.00" in r["report"]
        cursor = r["events"][-2]["seq"]
        stream = c.get(f"{url}/events?after={cursor}").text
        assert stream.count("data:") == 1 and "done" in stream
        assert c.get(url + "/download").text == r["report"]
        assert c.post(url + "/cancel").status_code == 409
    with client() as c:
        assert c.get(url).json() == r


def test_waiting_survives_and_can_cancel():
    with client() as c:
        url = post(c, "papers", "human computer interaction")
    with client() as c:
        assert c.get(url).json()["status"] == "waiting"
        assert c.get(url + "/download").status_code == 404
        assert c.post(url + "/cancel").is_success
        assert c.post(url + "/approve").status_code == 409


def test_approval_model(tmp_path, monkeypatch):
    with provider('{"plan":["整理","复核"],"tool":"outline"}', "# 会议安排") as (base, calls):
        monkeypatch.setenv("DEEPSEEK_API_KEY", "fixture")
        monkeypatch.setenv("DEEPSEEK_BASE_URL", base)
        with client() as c:
            url = post(c, "model", "安排会议")
            assert not calls and c.get(url).json()["status"] == "waiting"
            assert c.post(url + "/approve").is_success
            assert c.post(url + "/approve").status_code == 409
            result = wait(c, url)
            assert "会议安排" in result["report"]
            assert len(calls) == 2 and all(not x.get("tools") for x in calls)
            assert any("行动词" in e["text"] for e in result["events"])
            assert not list(tmp_path.glob(result["id"] + "-*"))


def test_boundaries(monkeypatch):
    monkeypatch.setenv("VELA_KEY", "a" * 32)
    with client() as c:
        assert c.get("/api/tasks").status_code == 401
        c.headers["Authorization"] = "Bearer " + "a" * 32
        assert c.get("/api/tasks").is_success
        assert c.post("/api/tasks", json={"engine": "model", "prompt": "go"}).status_code == 409
        assert c.post("/api/tasks", json={"engine": "notes", "prompt": " "}).status_code == 422
        assert c.get("/api/tasks/fake/download").status_code == 404
        del c.headers["x-vela"]
        assert c.post("/api/tasks", json={}).status_code == 403


def test_interrupt_recovery(tmp_path):
    db = tmp_path / "test.db"
    store = Store(db)
    job = dict(prompt="hello", engine="notes", material="", search=False)
    task = store.create(job)
    queued = store.create(job)
    store.change(task, "running", "started")
    store.db.close()
    store = Store(db)
    assert store.get(task)["status"] == "failed"
    assert store.next()["id"] == queued
    store.db.close()


def test_invalid_material_then_next_job():
    with client() as c:
        bad = post(c, "csv", "no columns")
        good = post(c)
        wait(c, bad, "failed")
        assert "开会" in wait(c, good)["report"]


def test_running_cancel(monkeypatch):
    import asyncio

    async def slow(*args):
        await asyncio.sleep(10)

    monkeypatch.setattr("vela.runner.run", slow)
    with client() as c:
        url = post(c)
        for _ in range(30):
            if c.get(url).json()["status"] == "running":
                break
            time.sleep(0.05)
        assert c.get(url).json()["status"] == "running"
        assert c.post(url + "/cancel").is_success
        wait(c, url, "cancelled")
        assert c.get(url + "/download").status_code == 404


def test_local_only():
    with TestClient(create_app(), base_url="http://localhost", client=("192.0.2.1", 5000)) as c:
        assert c.get("/api/tasks").status_code == 403
    with client() as c:
        assert c.get("/api/tasks", headers={"Host": "example.com"}).status_code == 403


def test_forbidden_tool(monkeypatch):
    with provider('{"plan":["检索"],"tool":"papers","query":"example"}') as (base, calls):
        monkeypatch.setenv("DEEPSEEK_API_KEY", "fixture")
        monkeypatch.setenv("DEEPSEEK_BASE_URL", base)
        with client() as c:
            url = post(c, "model", "test", search=False)
            assert c.post(url + "/approve").is_success
            result = wait(c, url, "failed")
            assert len(calls) == 1
            assert not any("Crossref" in e["text"] for e in result["events"])

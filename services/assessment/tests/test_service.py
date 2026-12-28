"""HTTP layer of the FastAPI service. Models are replaced by a stand-in; only routing and error handling are tested."""

import pytest

pytest.importorskip("httpx")
from fastapi.testclient import TestClient  # noqa: E402

import service.app as app_module  # noqa: E402


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setattr(app_module, "Models", lambda root: object())
    with TestClient(app_module.app, base_url="http://127.0.0.1:8770") as c:
        yield c


def test_health_lists_sentences_and_listeners(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True and len(body["sentences"]) == 6 and "client" in body["listeners"]
    assert r.headers["cache-control"] == "no-store"


def test_unknown_paths_and_wrong_methods_are_404_with_error_key(client):
    for r in (
        client.get("/api/nope"),
        client.post("/api/nope", content=b"{}"),
        client.get("/api/transcribe"),
        client.post("/api/health"),
        client.get("/api/health/"),
    ):
        assert r.status_code == 404 and r.json() == {"error": "Not found."}


def test_bad_json_is_400(client):
    r = client.post("/api/wording", content=b"{not json")
    assert r.status_code == 400 and "error" in r.json()


def test_validation_errors_are_400_with_the_same_messages(client):
    assert client.post("/api/turn", json={"answer": "  "}).json() == {"error": "There is no answer text to check."}
    assert client.post("/api/turn", json={"answer": "word " * 500}).json() == {"error": "The answer is too long."}
    assert client.post("/api/wording", json={"text": "Hi.", "listener": "alien"}).json() == {
        "error": "Unknown listener."
    }
    assert client.post("/api/wording", json={"text": " "}).status_code == 400
    assert client.post("/api/save?text=x&speaker=&rating=", content=b"x").status_code == 400


def test_oversized_upload_is_refused(client):
    r = client.post("/api/transcribe", content=b"0" * (9 * 1024 * 1024))
    assert r.status_code == 400 and r.json() == {"error": "That file is too large."}


def test_unreadable_audio_is_400(client):
    r = client.post("/api/pronunciation?text=hello", content=b"not audio")
    assert r.status_code == 400 and r.json() == {"error": "That is not a readable WAV file."}


def test_unexpected_failure_is_500_and_keeps_the_service_up(client, monkeypatch):
    def boom(*args):
        raise RuntimeError("boom")

    monkeypatch.setattr(app_module, "score_wording", boom)
    r = client.post("/api/wording", json={"text": "Hello.", "listener": "client"})
    assert r.status_code == 500 and r.json() == {"error": "RuntimeError"}
    assert client.get("/api/health").status_code == 200


def test_other_hosts_and_other_sites_are_refused(client):
    assert client.get("/api/health", headers={"host": "evil.example"}).status_code == 403
    for origin in ("https://evil.example", "null"):
        assert client.post("/api/wording", content=b"{}", headers={"origin": origin}).status_code == 403
    assert client.get("/api/health", headers={"origin": "http://localhost:3000"}).status_code == 200


def test_nothing_is_saved_unless_switched_on(client, monkeypatch):
    monkeypatch.delenv("SAVE_RECORDINGS", raising=False)
    called = []
    monkeypatch.setattr(app_module, "save_study", lambda *args: called.append(args))
    r = client.post("/api/save?text=x&speaker=a&rating=", content=b"x")
    assert r.status_code == 400 and "SAVE_RECORDINGS" in r.json()["error"]
    assert not called

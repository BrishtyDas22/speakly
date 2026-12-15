from fastapi.testclient import TestClient

from app.main import app

# No "with" block: startup does not run, so no model is downloaded.
client = TestClient(app)


def test_cors_preflight_allows_configured_origin() -> None:
    response = client.options(
        "/speech/transcribe",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"

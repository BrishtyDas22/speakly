from fastapi.testclient import TestClient

from app.main import app
from app.voice_assessment import politeness, relevance
from app.voice_assessment.models import ModelMissingError

# No "with" block: startup does not run, so no model is downloaded.
client = TestClient(app)
PREFIX = "/v1/voice-assessment"


def test_relevance_endpoint(monkeypatch):
    monkeypatch.setattr(relevance, "entailment", lambda answer, hypothesis: 0.9)
    response = client.post(
        f"{PREFIX}/relevance",
        json={
            "answer": "I take the bus to work every day.",
            "hint": "A good answer says how the learner travels to work.",
        },
    )
    assert response.status_code == 200 and response.json()["label"] == "on topic"


def test_politeness_endpoint(monkeypatch):
    monkeypatch.setattr(politeness, "z_score", lambda text: 1.0)
    assert client.post(f"{PREFIX}/politeness", json={"text": "Could you help me, please?"}).json()["label"] == "polite"


def test_a_model_that_is_not_installed_is_503_not_a_made_up_score(monkeypatch):
    def missing(text):
        raise ModelMissingError("politeness: set POLITENESS_DIR or POLITENESS_REPO")

    monkeypatch.setattr(politeness, "z_score", missing)
    response = client.post(f"{PREFIX}/politeness", json={"text": "Send it."})
    assert response.status_code == 503 and response.json()["error"]["code"] == "MODEL_MISSING"

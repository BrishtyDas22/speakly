"""Voice assessment endpoints: relevance and politeness (see app/voice_assessment/).

Errors use the assessment format { "error": { "code", "message" } } that the Role Play client already reads.
"""

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.voice_assessment import politeness, relevance
from app.voice_assessment.models import ModelMissingError

router = APIRouter()
MAX_TEXT = 2000


class RelevanceRequest(BaseModel):
    answer: str = Field(max_length=MAX_TEXT)
    reference: str | None = Field(default=None, max_length=500)  # the question
    hint: str | None = Field(default=None, max_length=500)  # what a good answer contains (Role Play sends one sentence)


class PolitenessRequest(BaseModel):
    text: str = Field(max_length=MAX_TEXT)


def failure(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


@router.post("/relevance")
def relevance_check(body: RelevanceRequest):
    try:
        return relevance.check(body.answer, body.reference, body.hint)
    except ModelMissingError as error:
        return failure(503, "MODEL_MISSING", str(error))


@router.post("/politeness")
def politeness_check(body: PolitenessRequest):
    try:
        return politeness.check(body.text)
    except ModelMissingError as error:
        return failure(503, "MODEL_MISSING", str(error))

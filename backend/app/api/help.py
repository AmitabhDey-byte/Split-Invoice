import re
from typing import Annotated

from fastapi import APIRouter, Request
from pydantic import Field, StringConstraints

from app.api.dependencies import client_ip, runtime
from app.core.errors import AppError
from app.domain.help.retrieval import ARTICLES, retrieve
from app.domain.schemas import Input

router = APIRouter(prefix="/api/help", tags=["help"])
Question = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=400)]
PRIVATE_KEY = re.compile(r"\b(?:S[A-Z2-7]{55}|AIza[\w-]{30,}|sk-[\w-]{20,})\b")
UNKNOWN = "I couldn’t find an answer in the SplitInvoice help docs. Try a more specific question or visit Contact."


class HelpQuestion(Input):
    question: Question
    history: Annotated[list[Question], Field(max_length=3)] = Field(default_factory=list)


@router.get("")
def help_library(request: Request):
    return {
        "geminiEnabled": runtime(request).gemini is not None,
        "articles": [{**article.source, "text": article.text} for article in ARTICLES],
    }


@router.post("/ask")
def ask_help(body: HelpQuestion, request: Request):
    context = runtime(request)
    context.limits.check("help", client_ip(request))
    if any(PRIVATE_KEY.search(entry) for entry in [body.question, *body.history]):
        raise AppError(
            "sensitive_question", "Remove the API key or private wallet key before sending your question.", 422
        )
    articles = retrieve(body.question, body.history)
    if not articles:
        return reply(UNKNOWN, [], "unanswered")
    model = context.gemini
    if model and model_budget(context):
        result = model.answer(body.question, body.history, articles)
        if result and not result.source_ids:
            return reply(UNKNOWN, [], "unanswered")
        if result:
            sources = [article for article in articles if article.id in result.source_ids]
            if sources and {article.id for article in sources} == set(result.source_ids) and result.answer.strip():
                return reply(result.answer.strip(), sources, "gemini")
    return reply(articles[0].text, articles, "docs")


def model_budget(context):
    try:
        context.limits.check("help_model", "help-assistant")
        return True
    except AppError as error:
        if error.status in {429, 503}:
            return False
        raise


def reply(answer, articles, mode):
    return {"answer": answer, "sources": [article.source for article in articles], "mode": mode}

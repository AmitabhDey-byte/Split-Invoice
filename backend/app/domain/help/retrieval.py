import json
import math
import re
from dataclasses import dataclass
from pathlib import Path

STOP_WORDS = set(
    "a an and are as at can could did do does for from had has have how i if in is it me my of on or our so that the their then there this to was we what when where which who why will with would you your".split()
)


def terms(text):
    return set(re.findall(r"[a-z0-9]+", text.lower())) - STOP_WORDS


@dataclass(frozen=True)
class Article:
    id: str
    title: str
    keywords: str
    text: str

    @property
    def source(self):
        return {"id": self.id, "title": self.title, "url": f"/help#{self.id}"}


ARTICLES = tuple(
    Article(**row) for row in json.loads(Path(__file__).with_name("articles.json").read_text(encoding="utf-8"))
)
INDEX = tuple(
    (article, terms(article.title), terms(article.keywords), terms(article.text)) for article in ARTICLES
)


def retrieve(question, history):
    query = terms(question)
    earlier = terms(history[-1]) if history and len(query) <= 4 else set()
    frequencies = {
        term: math.log(
            1 + len(INDEX) / (1 + sum(term in title | keywords | body for _, title, keywords, body in INDEX))
        )
        for term in query | earlier
    }
    ranked = []
    for article, title, keywords, body in INDEX:
        score = sum(
            frequencies[term] * (3 if term in title else 2 if term in keywords else 1 if term in body else 0)
            for term in query
        )
        context = sum(frequencies[term] for term in earlier & (title | keywords)) * 0.45
        if score >= 1.3 or (score > 0 and context >= 1.3) or (len(query) <= 1 and context >= 2):
            ranked.append((score + context, article))
    ranked.sort(key=lambda entry: entry[0], reverse=True)
    if not ranked:
        return []
    return [article for value, article in ranked[:3] if value >= ranked[0][0] * 0.38]

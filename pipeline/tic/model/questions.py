"""First-call questions (SPEC 6.6): both `always` questions, then the first matching conditional."""

from __future__ import annotations

from typing import Any


def questions_for(conditions: dict[str, bool], product_type: str | None, q: dict[str, Any]) -> list[str]:
    out = list(q["always"])
    for rule in q["conditional"]:
        if conditions.get(rule["when"]):
            text = rule["question"]
            if "{product_type}" in text:
                if not product_type:
                    continue
                text = text.replace("{product_type}", product_type)
            out.append(text)
            break
    return out[:3]

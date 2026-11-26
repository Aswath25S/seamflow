"""Two kinds of pain (SPEC 6.4). FULL DETAIL product types only; thresholds from assumptions."""

from __future__ import annotations

from typing import Any

CAPACITY_COPY = ("Few approved checkers usually means long queues: the checkers that exist are stretched, "
                 "and every hour of expert time saved goes straight to the backlog.")
COMPETITION_COPY = ("Many checkers compete for the same manufacturers. Seamflow's own analysis argues "
                    "turnaround, progress visibility and audit-ready records decide who keeps the client.")


def pain_type(n_checkers: int, depth: str, a: dict[str, Any]) -> str:
    if depth != "full":
        return "none"
    if n_checkers <= a["capacity_pain_max_checkers"]:
        return "capacity"
    if n_checkers >= a["competition_pain_min_checkers"]:
        return "competition"
    return "none"

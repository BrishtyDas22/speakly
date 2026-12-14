"""Topic pool for Surprise Me: random selection that skips the topics a learner already had in this cycle."""

from __future__ import annotations

import json
import random
from dataclasses import dataclass
from pathlib import Path

# The topic list. The Prisma seed script (apps/api) loads the same file into the RoleplayTopicSeed table.
TOPICS_FILE = Path(__file__).with_name("topics.json")


@dataclass(frozen=True)
class TopicSeed:
    id: str
    category: str
    title: str
    ai_role: str
    user_role: str
    listener: str
    situation: str
    difficulty: str


def load_topics(path: Path = TOPICS_FILE) -> list[TopicSeed]:
    with path.open(encoding="utf-8") as f:
        return [TopicSeed(**row) for row in json.load(f)]


class TopicPool:
    def __init__(self, seeds: list[TopicSeed] | None = None):
        self.seeds = seeds if seeds is not None else load_topics()
        self._by_id = {s.id: s for s in self.seeds}

    def get(self, topic_id: str) -> TopicSeed | None:
        return self._by_id.get(topic_id)

    def pick(
        self,
        exclude_ids: list[str] | None = None,
        level: str | None = None,
        rng: random.Random | None = None,
    ) -> TopicSeed:
        """Random seed, avoiding `exclude_ids`. Prefers the learner's level when possible."""
        rng = rng or random
        excluded = set(exclude_ids or [])
        pool = [s for s in self.seeds if s.id not in excluded] or list(self.seeds)
        if level:
            same_level = [s for s in pool if s.difficulty == level]
            # Keep some variety: use level match only when there are enough of them.
            if len(same_level) >= 5:
                pool = same_level
        return rng.choice(pool)

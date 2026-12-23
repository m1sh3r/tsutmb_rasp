import json
from pathlib import Path

import pytest

PROCESSED_DIR = Path("data/processed")
HAS_PROCESSED = (PROCESSED_DIR / "lessons.json").is_file()


@pytest.mark.skipif(not HAS_PROCESSED, reason="data/processed snapshot not present")
def test_processed_snapshot_invariants() -> None:
    groups = json.loads((PROCESSED_DIR / "groups.json").read_text(encoding="utf-8"))
    lessons = json.loads((PROCESSED_DIR / "lessons.json").read_text(encoding="utf-8"))
    qa_report = json.loads((PROCESSED_DIR / "qa_report.json").read_text(encoding="utf-8"))

    assert len(groups) > 0
    assert all(item["source_url"] for item in groups)
    assert all(1 <= item["pair_number"] <= 7 for item in lessons)
    assert all(item["source_url"] for item in lessons)

    lessons_3004 = [item for item in lessons if item["group_code"] == "0401/3004"]
    dates_3004 = {item["lesson_date"] for item in lessons_3004}
    assert "2026-12-08" in dates_3004
    assert "2026-12-09" in dates_3004
    assert "2026-12-23" not in dates_3004

    deferred_subjects = {
        item["raw_text"]
        for item in qa_report["deferred_cells"]
        if item["reason"] == "slash_in_subject"
    }
    lesson_subjects = {item["subject"] for item in lessons}
    assert deferred_subjects.isdisjoint(lesson_subjects)

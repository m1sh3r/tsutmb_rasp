import json
from datetime import date
from pathlib import Path

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.loader import run_loader
from backend.storage.db import engine
from backend.storage.models import (
    BellSlot,
    Building,
    DeferredCell,
    Group,
    Lesson,
    RejectedFile,
    SourceFile,
    WeekInterval,
)

pytestmark = pytest.mark.usefixtures("database")


def _write_json(path: Path, payload: object) -> None:
    path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")


def test_run_loader_is_idempotent_and_preserves_lesson_date(tmp_path: Path) -> None:
    _write_json(
        tmp_path / "source_files.json",
        [
            {
                "file_id": "loader-file-1",
                "faculty": "ФИТиЭ",
                "faculty_slug": "fitie",
                "education_level": "бакалавриат",
                "group_code": "0401/5001",
                "source_url": "https://example.test/5001.pdf",
                "local_filename": "5001.pdf",
                "collected_at": "2026-11-01T10:00:00Z",
                "status": "parsed",
                "error_reason": None,
                "sha256": "b" * 64,
                "file_size_bytes": 512,
                "page_count": 2,
            }
        ],
    )
    _write_json(
        tmp_path / "groups.json",
        [
            {
                "group_code": "0401/5001",
                "faculty": "ФИТиЭ",
                "faculty_slug": "fitie",
                "education_level": "бакалавриат",
                "source_file_id": "loader-file-1",
                "source_url": "https://example.test/5001.pdf",
                "lessons_count": 1,
                "deferred_cells_count": 1,
            }
        ],
    )
    _write_json(
        tmp_path / "lessons.json",
        [
            {
                "lesson_id": "loader-lesson-1",
                "source_file_id": "loader-file-1",
                "source_url": "https://example.test/5001.pdf",
                "faculty": "ФИТиЭ",
                "education_level": "бакалавриат",
                "group_code": "0401/5001",
                "day_of_week": "Вторник",
                "weekday_index": 2,
                "lesson_date": "2026-12-08",
                "week_parity": "odd",
                "pair_number": 2,
                "start_time": "10:40",
                "end_time": "12:10",
                "subject": "Базы данных",
                "lesson_type": "Лекции",
                "teacher": "Соловьев Д. С.",
                "subgroup": None,
                "room": {
                    "raw_code": "410 - К4",
                    "normalized_code": "410к4",
                    "room_number": "410",
                    "building_number": 4,
                    "building_label": "№ 4",
                    "building_address": "ул. Советская, д.6",
                    "address_status": "found",
                    "building_matched": True,
                },
                "raw_cell_text": "Базы данных",
            }
        ],
    )
    _write_json(
        tmp_path / "week_grid.json",
        {
            "intervals": [
                {
                    "start_date": "2026-12-07",
                    "end_date": "2026-12-13",
                    "parity": "odd",
                    "raw_text": "07.12.2026-13.12.2026",
                    "source_url": "https://example.test/weeks",
                }
            ]
        },
    )
    _write_json(
        tmp_path / "bell_schedule.json",
        {
            "slots": [
                {
                    "pair_number": 2,
                    "start_time": "10:40",
                    "end_time": "12:10",
                    "raw_text": "2 пара 10:40-12:10",
                }
            ]
        },
    )
    _write_json(
        tmp_path / "buildings.json",
        {
            "buildings": [
                {
                    "building_number": 4,
                    "label": "№ 4",
                    "address": "ул. Советская, д.6",
                    "address_status": "found",
                    "department_name": "ФИТиЭ",
                    "raw_building": "№ 4",
                    "raw_address": "ул. Советская, д.6",
                }
            ]
        },
    )
    _write_json(
        tmp_path / "qa_report.json",
        {
            "deferred_cells": [
                {
                    "source_file_id": "loader-file-1",
                    "source_url": "https://example.test/5001.pdf",
                    "faculty": "ФИТиЭ",
                    "group_code": "0401/5001",
                    "page_number": 1,
                    "row_index": 2,
                    "day_of_week": "Среда",
                    "lesson_date": None,
                    "pair_number_raw": "8 пара",
                    "raw_text": "8 пара",
                    "raw_room": None,
                    "reason": "pair_number_out_of_range",
                    "details": None,
                }
            ]
        },
    )
    _write_json(tmp_path / "rejected_files.json", [])

    run_loader(tmp_path)
    run_loader(tmp_path)

    with Session(engine) as session:
        lesson = session.get(Lesson, "loader-lesson-1")
        assert lesson is not None
        assert lesson.lesson_date == date(2026, 12, 8)
        assert session.scalar(select(func.count()).select_from(SourceFile)) == 3
        assert session.scalar(select(func.count()).select_from(Group)) == 3
        assert session.scalar(select(func.count()).select_from(BellSlot)) == 1
        assert session.scalar(select(func.count()).select_from(Building)) == 1
        assert session.scalar(select(func.count()).select_from(DeferredCell)) == 1
        assert session.scalar(select(func.count()).select_from(RejectedFile)) == 0
        assert session.scalar(select(func.count()).select_from(WeekInterval)) == 5

    _write_json(tmp_path / "qa_report.json", {"deferred_cells": []})
    run_loader(tmp_path)
    with Session(engine) as session:
        assert session.scalar(select(func.count()).select_from(DeferredCell)) == 0

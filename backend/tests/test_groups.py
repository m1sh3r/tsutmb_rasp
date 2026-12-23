from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.main import app
from backend.storage.db import engine
from backend.storage.models import Lesson

pytestmark = pytest.mark.usefixtures("database")

client = TestClient(app)


def test_list_groups_returns_full_time_groups() -> None:
    response = client.get("/groups")
    assert response.status_code == 200
    codes = [item["group_code"] for item in response.json()]
    assert "0401/1003" in codes
    assert "0401/3004" in codes


def test_group_view_preserves_multiple_subgroups_in_same_slot() -> None:
    with Session(engine) as session:
        session.add_all(
            [
                Lesson(
                    lesson_id="sub-1",
                    source_file_id="test-source-dated",
                    source_url="https://example.test/0401-3004.pdf",
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code="0401/3004",
                    day_of_week="Понедельник",
                    weekday_index=1,
                    lesson_date=date(2026, 11, 9),
                    week_parity="odd",
                    pair_number=2,
                    start_time="10:40",
                    end_time="12:10",
                    subject="Английский язык",
                    lesson_type="Практ. раб.",
                    teacher="Иванова И. И.",
                    subgroup="1 подгруппа",
                    room_raw_code="201 - К4",
                    room_normalized_code="201к4",
                    room_number="201",
                    building_number=4,
                    building_label="№ 4",
                    building_address="ул. Советская, д.6",
                    address_status="found",
                    building_matched=True,
                    raw_cell_text="Английский язык",
                ),
                Lesson(
                    lesson_id="sub-2",
                    source_file_id="test-source-dated",
                    source_url="https://example.test/0401-3004.pdf",
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code="0401/3004",
                    day_of_week="Понедельник",
                    weekday_index=1,
                    lesson_date=date(2026, 11, 9),
                    week_parity="odd",
                    pair_number=2,
                    start_time="10:40",
                    end_time="12:10",
                    subject="Английский язык",
                    lesson_type="Практ. раб.",
                    teacher="Петрова П. П.",
                    subgroup="2 подгруппа",
                    room_raw_code="202 - К4",
                    room_normalized_code="202к4",
                    room_number="202",
                    building_number=4,
                    building_label="№ 4",
                    building_address="ул. Советская, д.6",
                    address_status="found",
                    building_matched=True,
                    raw_cell_text="Английский язык",
                ),
            ]
        )
        session.commit()

    response = client.get("/groups/0401/3004")
    assert response.status_code == 200
    cells = response.json()["cells"]
    monday_pair_2 = [
        cell for cell in cells if cell["weekday_index"] == 1 and cell["pair_number"] == 2
    ]
    assert len(monday_pair_2) == 1
    subgroups = sorted(item["subgroup"] for item in monday_pair_2[0]["odd"])
    assert subgroups == ["1 подгруппа", "2 подгруппа"]


def test_group_view_unknown_group_returns_404() -> None:
    response = client.get("/groups/9999/9999")
    assert response.status_code == 404


def test_group_view_filters_dated_group_by_two_week_window() -> None:
    nov = client.get("/groups/0401/3004", params={"date_str": "2026-11-11"})
    dec_odd = client.get("/groups/0401/3004", params={"date_str": "2026-12-09"})
    dec_even = client.get("/groups/0401/3004", params={"date_str": "2026-12-16"})
    empty = client.get("/groups/0401/3004", params={"date_str": "2026-12-23"})
    outside = client.get("/groups/0401/3004", params={"date_str": "2026-01-15"})
    invalid = client.get("/groups/0401/3004", params={"date_str": "bad-date"})

    assert nov.status_code == 200
    assert dec_odd.status_code == 200
    assert dec_even.status_code == 200
    assert empty.status_code == 200
    assert outside.status_code == 200
    assert invalid.status_code == 422

    nov_subjects = [item["subject"] for cell in nov.json()["cells"] for item in cell["odd"]]
    dec_odd_subjects = [
        item["subject"] for cell in dec_odd.json()["cells"] for item in cell["odd"]
    ]
    dec_even_subjects = [
        item["subject"] for cell in dec_even.json()["cells"] for item in cell["odd"]
    ]
    assert nov_subjects == ["Интернет вещей"]
    assert dec_odd_subjects == ["Безопасность пользователей инфокоммуникационных технологий"]
    assert dec_even_subjects == dec_odd_subjects
    assert empty.json()["cells"] == []
    assert outside.json()["cells"] == []


def test_group_view_drops_expanded_appendix_stub() -> None:
    with Session(engine) as session:
        session.add_all(
            [
                Lesson(
                    lesson_id="gv-stub",
                    source_file_id="test-source-dated",
                    source_url="https://example.test/0401-3004.pdf",
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code="0401/3004",
                    day_of_week="Четверг",
                    weekday_index=4,
                    lesson_date=date(2026, 12, 10),
                    week_parity="odd",
                    pair_number=1,
                    start_time="09:00",
                    end_time="10:30",
                    subject="Иностранный язык",
                    lesson_type="Лаб. раб.",
                    teacher=None,
                    subgroup=None,
                    room_raw_code=None,
                    room_normalized_code=None,
                    room_number=None,
                    building_number=None,
                    building_label=None,
                    building_address=None,
                    address_status=None,
                    building_matched=None,
                    raw_cell_text="Иностранный язык (Лаб. раб.)*",
                ),
                Lesson(
                    lesson_id="gv-real",
                    source_file_id="test-source-dated",
                    source_url="https://example.test/0401-3004.pdf",
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code="0401/3004",
                    day_of_week="Четверг",
                    weekday_index=4,
                    lesson_date=date(2026, 12, 10),
                    week_parity="odd",
                    pair_number=1,
                    start_time="09:00",
                    end_time="10:30",
                    subject="Английский язык 1 уровень",
                    lesson_type="Лаб. раб.",
                    teacher="Худанян А. Н.",
                    subgroup="ИА 11-36",
                    room_raw_code="245 - К4",
                    room_normalized_code="245к4",
                    room_number="245",
                    building_number=4,
                    building_label="№ 4",
                    building_address="ул. Советская, д.6",
                    address_status="found",
                    building_matched=True,
                    raw_cell_text="Английский язык 1 уровень ИА 11-36",
                ),
            ]
        )
        session.commit()

    response = client.get("/groups/0401/3004", params={"date_str": "2026-12-10"})
    assert response.status_code == 200
    thu_pair_1 = [
        cell
        for cell in response.json()["cells"]
        if cell["weekday_index"] == 4 and cell["pair_number"] == 1
    ]
    assert len(thu_pair_1) == 1
    assert [item["subject"] for item in thu_pair_1[0]["odd"]] == ["Английский язык 1 уровень"]


def test_group_view_undated_group_keeps_template_with_date_str() -> None:
    response = client.get("/groups/0401/1003", params={"date_str": "2026-11-16"})
    assert response.status_code == 200
    even_subjects = [item["subject"] for cell in response.json()["cells"] for item in cell["even"]]
    assert even_subjects == ["Математический анализ"]


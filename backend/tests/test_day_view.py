from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.main import app
from backend.app.services.parity import today_in_tz
from backend.storage.db import engine
from backend.storage.models import Lesson

pytestmark = pytest.mark.usefixtures("database")

client = TestClient(app)


def test_day_view_sunday_has_no_lessons() -> None:
    response = client.get("/groups/0401/1003/day", params={"date_str": "2026-11-15"})
    assert response.status_code == 200
    body = response.json()
    assert body["today"]["note"] == "пар нет"
    assert body["today"]["lessons"] == []


def test_day_view_outside_grid_undefined() -> None:
    response = client.get("/groups/0401/1003/day", params={"date_str": "2026-01-15"})
    assert response.status_code == 200
    body = response.json()
    assert body["parity"] is None
    assert body["parity_label"] == "неделя не определена"


def test_day_view_tomorrow_after_saturday() -> None:
    response = client.get("/groups/0401/1003/day", params={"date_str": "2026-11-14"})
    assert response.status_code == 200
    body = response.json()
    assert body["tomorrow"]["date"] == "2026-11-16"
    assert body["tomorrow"]["weekday_index"] == 1
    assert body["tomorrow"]["parity"] == "even"


def test_day_view_tomorrow_after_sunday_is_next_monday() -> None:
    response = client.get("/groups/0401/1003/day", params={"date_str": "2026-11-15"})
    assert response.status_code == 200
    body = response.json()
    assert body["tomorrow"]["date"] == "2026-11-16"
    assert body["tomorrow"]["weekday_index"] == 1
    assert body["tomorrow"]["parity"] == "even"


def test_day_view_dated_group_empty_date_returns_no_lessons() -> None:
    response = client.get("/groups/0401/3004/day", params={"date_str": "2026-12-23"})
    assert response.status_code == 200
    body = response.json()
    assert body["today"]["parity"] == "odd"
    assert body["today"]["lessons"] == []
    assert body["today"]["note"] == "пар нет"


def test_day_view_dated_group_filters_by_exact_date() -> None:
    nov_response = client.get("/groups/0401/3004/day", params={"date_str": "2026-11-11"})
    dec_response = client.get("/groups/0401/3004/day", params={"date_str": "2026-12-09"})
    assert nov_response.status_code == 200
    assert dec_response.status_code == 200
    nov_subjects = [item["subject"] for item in nov_response.json()["today"]["lessons"]]
    dec_subjects = [item["subject"] for item in dec_response.json()["today"]["lessons"]]
    assert nov_subjects == ["Интернет вещей"]
    assert dec_subjects == ["Безопасность пользователей инфокоммуникационных технологий"]


def test_day_view_undated_group_uses_weekday_and_parity() -> None:
    response = client.get("/groups/0401/1003/day", params={"date_str": "2026-11-16"})
    assert response.status_code == 200
    body = response.json()
    assert [item["subject"] for item in body["today"]["lessons"]] == ["Математический анализ"]


def test_day_view_marks_same_time_twice_without_subgroups() -> None:
    with Session(engine) as session:
        session.add(
            Lesson(
                lesson_id="overlap-same-slot",
                source_file_id="test-source-dated",
                source_url="https://example.test/0401-3004.pdf",
                faculty="ФИТиЭ",
                education_level="бакалавриат",
                group_code="0401/3004",
                day_of_week="Среда",
                weekday_index=3,
                lesson_date=date(2026, 12, 9),
                week_parity="odd",
                pair_number=5,
                start_time="15:50",
                end_time="17:20",
                subject="Параллельная дисциплина",
                lesson_type="Лекции",
                teacher="Сидоров С. С.",
                subgroup=None,
                room_raw_code="410 - К4",
                room_normalized_code="410к4",
                room_number="410",
                building_number=4,
                building_label="№ 4",
                building_address="ул. Советская, д.6",
                address_status="found",
                building_matched=True,
                raw_cell_text="Параллельная дисциплина",
            )
        )
        session.commit()

    response = client.get("/groups/0401/3004/day", params={"date_str": "2026-12-09"})
    assert response.status_code == 200
    assert response.json()["today"]["note"] == "две пары в одно время"


def test_day_view_does_not_mark_same_time_twice_for_different_subgroups() -> None:
    with Session(engine) as session:
        session.add_all(
            [
                Lesson(
                    lesson_id="day-sub-1",
                    source_file_id="test-source-dated",
                    source_url="https://example.test/0401-3004.pdf",
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code="0401/3004",
                    day_of_week="Понедельник",
                    weekday_index=1,
                    lesson_date=date(2026, 12, 7),
                    week_parity="odd",
                    pair_number=1,
                    start_time="09:00",
                    end_time="10:30",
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
                    lesson_id="day-sub-2",
                    source_file_id="test-source-dated",
                    source_url="https://example.test/0401-3004.pdf",
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code="0401/3004",
                    day_of_week="Понедельник",
                    weekday_index=1,
                    lesson_date=date(2026, 12, 7),
                    week_parity="odd",
                    pair_number=1,
                    start_time="09:00",
                    end_time="10:30",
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

    response = client.get("/groups/0401/3004/day", params={"date_str": "2026-12-07"})
    assert response.status_code == 200
    body = response.json()["today"]
    assert len(body["lessons"]) == 2
    assert body["note"] is None


def test_day_view_unknown_group_404_and_invalid_date_422() -> None:
    not_found = client.get("/groups/9999/9999/day", params={"date_str": "2026-12-09"})
    bad_date = client.get("/groups/0401/3004/day", params={"date_str": "not-a-date"})
    assert not_found.status_code == 404
    assert bad_date.status_code == 422


def test_today_in_tz_returns_date() -> None:
    assert isinstance(today_in_tz(), date)


def test_day_view_drops_expanded_appendix_stub_and_keeps_standalone_stub() -> None:
    with Session(engine) as session:
        session.add_all(
            [
                Lesson(
                    lesson_id="stub-expanded",
                    source_file_id="test-source-dated",
                    source_url="https://example.test/0401-3004.pdf",
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code="0401/3004",
                    day_of_week="Четверг",
                    weekday_index=4,
                    lesson_date=date(2026, 11, 12),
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
                    lesson_id="stub-real-subgroup",
                    source_file_id="test-source-dated",
                    source_url="https://example.test/0401-3004.pdf",
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code="0401/3004",
                    day_of_week="Четверг",
                    weekday_index=4,
                    lesson_date=date(2026, 11, 12),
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
                    raw_cell_text="Английский язык 1 уровень ИА 11-36 (Лаб. раб.)",
                ),
                Lesson(
                    lesson_id="stub-standalone",
                    source_file_id="test-source-dated",
                    source_url="https://example.test/0401-3004.pdf",
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code="0401/3004",
                    day_of_week="Четверг",
                    weekday_index=4,
                    lesson_date=date(2026, 11, 12),
                    week_parity="odd",
                    pair_number=2,
                    start_time="10:40",
                    end_time="12:10",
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
            ]
        )
        session.commit()

    response = client.get("/groups/0401/3004/day", params={"date_str": "2026-11-12"})
    assert response.status_code == 200
    lessons = response.json()["today"]["lessons"]
    assert [(item["pair_number"], item["subject"]) for item in lessons] == [
        (1, "Английский язык 1 уровень"),
        (2, "Иностранный язык"),
    ]


def test_day_view_week_returns_monday_to_saturday_including_on_sunday() -> None:
    response = client.get("/groups/0401/3004/day", params={"date_str": "2026-11-15"})
    assert response.status_code == 200
    body = response.json()
    week = body["week"]
    assert len(week) == 6
    assert [day["weekday_index"] for day in week] == [1, 2, 3, 4, 5, 6]
    assert week[0]["date"] == "2026-11-09"
    assert week[-1]["date"] == "2026-11-14"
    assert all(day["parity"] == "odd" for day in week)
    assert body["tomorrow"]["date"] == "2026-11-16"
    assert body["tomorrow"]["parity"] == "even"




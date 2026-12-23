from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.main import app
from backend.app.services.room_occupancy import normalize_room_code
from backend.storage.db import engine
from backend.storage.models import Lesson

pytestmark = pytest.mark.usefixtures("database")

client = TestClient(app)


def test_normalize_room_code_ignores_spaces_and_hyphens() -> None:
    assert normalize_room_code("501 - К9") == normalize_room_code("501-К9")


def test_room_occupancy_unknown_room_empty() -> None:
    response = client.get(
        "/rooms/occupancy",
        params={"code": "999-К99", "date_str": "2026-11-10"},
    )
    assert response.status_code == 200
    assert response.json()["matches"] == []


def test_room_occupancy_respects_lesson_date() -> None:
    occupied = client.get(
        "/rooms/occupancy",
        params={"code": "411-К2", "date_str": "2026-12-09"},
    )
    empty = client.get(
        "/rooms/occupancy",
        params={"code": "411 - К2", "date_str": "2026-12-23"},
    )
    assert occupied.status_code == 200
    assert empty.status_code == 200
    matches = occupied.json()["matches"]
    assert len(matches) == 1
    assert matches[0]["lessons"][0]["group_code"] == "0401/3004"
    assert empty.json()["matches"] == []


def test_room_occupancy_number_only_returns_all_buildings() -> None:
    with Session(engine) as session:
        session.add(
            Lesson(
                lesson_id="room-303-k2",
                source_file_id="test-source-dated",
                source_url="https://example.test/0401-3004.pdf",
                faculty="ФИТиЭ",
                education_level="бакалавриат",
                group_code="0401/3004",
                day_of_week="Среда",
                weekday_index=3,
                lesson_date=date(2026, 11, 11),
                week_parity="odd",
                pair_number=6,
                start_time="17:30",
                end_time="19:00",
                subject="Сети ЭВМ",
                lesson_type="Лекции",
                teacher="Скрипкин А. С.",
                room_raw_code="303 - К2",
                room_normalized_code="303к2",
                room_number="303",
                building_number=2,
                building_label="№ 2",
                building_address="Комсомольская пл., д. 5",
                address_status="found",
                building_matched=True,
                raw_cell_text="Сети ЭВМ",
            )
        )
        session.commit()

    response = client.get("/rooms/occupancy", params={"code": "303", "date_str": "2026-11-11"})
    assert response.status_code == 200
    codes = sorted(item["room_normalized_code"] for item in response.json()["matches"])
    assert codes == ["303к2", "303к4"]


def test_room_occupancy_sunday_outside_grid_and_invalid_date() -> None:
    sunday = client.get("/rooms/occupancy", params={"code": "411-К2", "date_str": "2026-11-15"})
    outside = client.get("/rooms/occupancy", params={"code": "411-К2", "date_str": "2026-01-15"})
    invalid = client.get("/rooms/occupancy", params={"code": "411-К2", "date_str": "bad"})
    assert sunday.status_code == 200
    assert outside.status_code == 200
    assert sunday.json()["matches"] == []
    assert outside.json()["matches"] == []
    assert invalid.status_code == 422


def test_room_occupancy_includes_undated_group_and_em_dash() -> None:
    response = client.get(
        "/rooms/occupancy",
        params={"code": "101 — К9", "date_str": "2026-11-16"},
    )
    assert response.status_code == 200
    matches = response.json()["matches"]
    assert len(matches) == 1
    assert matches[0]["lessons"][0]["group_code"] == "0401/1003"



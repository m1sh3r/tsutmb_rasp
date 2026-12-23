import pytest
from fastapi.testclient import TestClient

from backend.app.main import app

pytestmark = pytest.mark.usefixtures("database")

client = TestClient(app)


def test_calendar_returns_parity_for_range_and_outside_grid() -> None:
    response = client.get(
        "/calendar",
        params={"from_date": "2026-11-15", "to_date": "2026-11-17"},
    )
    assert response.status_code == 200
    days = response.json()
    assert [(item["date"], item["weekday_index"], item["parity"]) for item in days] == [
        ("2026-11-15", 7, "odd"),
        ("2026-11-16", 1, "even"),
        ("2026-11-17", 2, "even"),
    ]
    outside = client.get(
        "/calendar",
        params={"from_date": "2026-01-15", "to_date": "2026-01-15"},
    )
    assert outside.status_code == 200
    assert outside.json()[0]["parity"] is None
    assert outside.json()[0]["parity_label"] == "неделя не определена"


@pytest.mark.parametrize(
    ("from_date", "to_date"),
    [
        ("bad-date", "2026-11-15"),
        ("2026-11-20", "2026-11-15"),
        ("2026-01-01", "2027-01-02"),
    ],
)
def test_calendar_rejects_invalid_dates_and_excessive_range(
    from_date: str,
    to_date: str,
) -> None:
    response = client.get("/calendar", params={"from_date": from_date, "to_date": to_date})
    assert response.status_code == 422


def test_calendar_marks_has_lessons_for_dated_and_undated_group() -> None:
    dated = client.get(
        "/calendar",
        params={
            "from_date": "2026-12-09",
            "to_date": "2026-12-23",
            "group_code": "0401/3004",
        },
    )
    assert dated.status_code == 200
    by_date = {item["date"]: item["has_lessons"] for item in dated.json()}
    assert by_date["2026-12-09"] is True
    assert by_date["2026-12-23"] is False

    undated = client.get(
        "/calendar",
        params={
            "from_date": "2026-11-15",
            "to_date": "2026-11-17",
            "group_code": "0401/1003",
        },
    )
    assert undated.status_code == 200
    undated_by_date = {item["date"]: item["has_lessons"] for item in undated.json()}
    assert undated_by_date["2026-11-15"] is False
    assert undated_by_date["2026-11-16"] is True
    assert undated_by_date["2026-11-17"] is False

    outside = client.get(
        "/calendar",
        params={
            "from_date": "2026-01-15",
            "to_date": "2026-01-15",
            "group_code": "0401/3004",
        },
    )
    unknown = client.get(
        "/calendar",
        params={
            "from_date": "2026-12-09",
            "to_date": "2026-12-09",
            "group_code": "9999/9999",
        },
    )
    assert outside.status_code == 200
    assert outside.json()[0]["has_lessons"] is False
    assert unknown.status_code == 200
    assert unknown.json()[0]["has_lessons"] is False


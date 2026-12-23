import pytest
from fastapi.testclient import TestClient

from backend.app.main import app

pytestmark = pytest.mark.usefixtures("database")

client = TestClient(app)


def test_search_empty_query_returns_empty() -> None:
    empty = client.get("/search", params={"field": "subject", "q": ""})
    spaces = client.get("/search", params={"field": "subject", "q": "   "})
    assert empty.status_code == 200
    assert spaces.status_code == 200
    assert empty.json()["results"] == []
    assert spaces.json()["results"] == []


def test_search_unknown_returns_empty() -> None:
    response = client.get("/search", params={"field": "subject", "q": "квантовая"})
    assert response.status_code == 200
    assert response.json()["results"] == []


def test_search_by_subject_teacher_and_room_normalizes_hyphens() -> None:
    by_subject = client.get("/search", params={"field": "subject", "q": "интернет"})
    by_teacher = client.get("/search", params={"field": "teacher", "q": "лопатин"})
    by_room_spaced = client.get("/search", params={"field": "room", "q": "411 - К2"})
    by_room_compact = client.get("/search", params={"field": "room", "q": "411-к2"})
    by_room_number = client.get("/search", params={"field": "room", "q": "411"})
    assert by_subject.status_code == 200
    assert by_teacher.status_code == 200
    assert by_room_spaced.status_code == 200
    assert by_room_compact.status_code == 200
    assert by_room_number.status_code == 200
    assert len(by_subject.json()["results"]) == 1
    assert len(by_teacher.json()["results"]) == 1
    assert len(by_room_spaced.json()["results"]) == 1
    assert by_room_spaced.json()["results"] == by_room_compact.json()["results"]
    assert by_room_spaced.json()["results"] == by_room_number.json()["results"]


def test_search_invalid_field_returns_422() -> None:
    response = client.get("/search", params={"field": "unknown", "q": "test"})
    assert response.status_code == 422


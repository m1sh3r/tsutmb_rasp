from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.main import app
from backend.storage.db import engine
from backend.storage.models import DeferredCell, RejectedFile

pytestmark = pytest.mark.usefixtures("database")

client = TestClient(app)


def test_qa_report_separates_deferred_and_rejected_and_isolates_from_user_views() -> None:
    with Session(engine) as session:
        session.add(
            DeferredCell(
                source_file_id="test-source-dated",
                source_url="https://example.test/0401-3004.pdf",
                faculty="ФИТиЭ",
                group_code="0401/3004",
                page_number=2,
                row_index=4,
                day_of_week="Среда",
                pair_number_raw="3 пара",
                raw_text="Физкультура/Адаптивная физкультура",
                raw_room="100 - К1",
                reason="slash_in_subject",
                details="слэш в названии",
            )
        )
        session.add(
            RejectedFile(
                file_id="broken-pdf",
                faculty="ФИТиЭ",
                group_code="0401/9999",
                source_url="https://example.test/broken.pdf",
                local_filename="broken.pdf",
                collected_at=datetime(2026, 11, 1, tzinfo=timezone.utc),
                status="rejected",
                reason="empty_text_layer",
                sha256="a" * 64,
            )
        )
        session.commit()

    qa = client.get("/qa/report")
    assert qa.status_code == 200
    body = qa.json()
    assert body["deferred_cells_count"] == 1
    assert body["rejected_files_count"] == 1
    assert body["deferred_by_reason"] == {"slash_in_subject": 1}
    assert body["deferred_cells"][0]["group_code"] == "0401/3004"
    assert body["rejected_files"][0]["file_id"] == "broken-pdf"

    search = client.get("/search", params={"field": "subject", "q": "Адаптивная"})
    assert search.status_code == 200
    assert search.json()["results"] == []

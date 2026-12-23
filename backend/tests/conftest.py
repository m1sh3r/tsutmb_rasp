import os
from collections.abc import Iterator
from datetime import date, datetime, timezone
from pathlib import Path

import pytest
from dotenv import dotenv_values
from sqlalchemy.orm import Session

GROUP_CODE = "0401/1003"
DATED_GROUP_CODE = "0401/3004"
SOURCE_FILE_ID = "test-source"
DATED_SOURCE_FILE_ID = "test-source-dated"
SOURCE_URL = "https://example.test/schedule.pdf"
DATED_SOURCE_URL = "https://example.test/0401-3004.pdf"


_DB_CONFIGURED = False


def pytest_configure(config: pytest.Config) -> None:
    global _DB_CONFIGURED
    test_db_url = os.environ.get("TEST_DATABASE_URL")
    if test_db_url:
        os.environ["DATABASE_URL"] = test_db_url
        _DB_CONFIGURED = True
        return
    if os.environ.get("DATABASE_URL"):
        _DB_CONFIGURED = True
        return
    env_file = Path(".env")
    if not env_file.is_file():
        return
    values = dotenv_values(env_file)
    file_test_url = values.get("TEST_DATABASE_URL")
    if file_test_url:
        os.environ["DATABASE_URL"] = file_test_url
        _DB_CONFIGURED = True
        return
    user = values.get("POSTGRES_USER")
    password = values.get("POSTGRES_PASSWORD")
    if user and password:
        os.environ["DATABASE_URL"] = (
            f"postgresql://{user}:{password}@localhost:5432/tsutmb_rasp_test"
        )
        _DB_CONFIGURED = True


@pytest.fixture
def database() -> Iterator[None]:
    if not _DB_CONFIGURED:
        pytest.fail(
            "Не найден .env и не задана TEST_DATABASE_URL / DATABASE_URL. "
            "Скопируйте .env.example в .env и укажите настройки тестовой БД PostgreSQL."
        )
    from backend.storage.db import Base, engine
    from backend.storage.models import Group, Lesson, SourceFile, WeekInterval

    Base.metadata.create_all(engine)
    with engine.begin() as connection:
        for table in reversed(Base.metadata.sorted_tables):
            connection.execute(table.delete())
    with Session(engine) as session:
        session.add_all(
            [
                SourceFile(
                    file_id=SOURCE_FILE_ID,
                    faculty="ФИТиЭ",
                    faculty_slug="fitie",
                    education_level="бакалавриат",
                    group_code=GROUP_CODE,
                    source_url=SOURCE_URL,
                    local_filename="schedule.pdf",
                    collected_at=datetime(2026, 11, 1, tzinfo=timezone.utc),
                    status="parsed",
                    sha256="0" * 64,
                    file_size_bytes=1024,
                    page_count=1,
                ),
                SourceFile(
                    file_id=DATED_SOURCE_FILE_ID,
                    faculty="ФИТиЭ",
                    faculty_slug="fitie",
                    education_level="бакалавриат",
                    group_code=DATED_GROUP_CODE,
                    source_url=DATED_SOURCE_URL,
                    local_filename="0401-3004.pdf",
                    collected_at=datetime(2026, 11, 1, tzinfo=timezone.utc),
                    status="parsed",
                    sha256="1" * 64,
                    file_size_bytes=2048,
                    page_count=19,
                ),
            ]
        )
        session.flush()
        session.add_all(
            [
                Group(
                    group_code=GROUP_CODE,
                    faculty="ФИТиЭ",
                    faculty_slug="fitie",
                    education_level="бакалавриат",
                    source_file_id=SOURCE_FILE_ID,
                    source_url=SOURCE_URL,
                ),
                Group(
                    group_code=DATED_GROUP_CODE,
                    faculty="ФИТиЭ",
                    faculty_slug="fitie",
                    education_level="бакалавриат",
                    source_file_id=DATED_SOURCE_FILE_ID,
                    source_url=DATED_SOURCE_URL,
                ),
            ]
        )
        session.flush()
        session.add_all(
            [
                WeekInterval(
                    start_date=date(2026, 11, 9),
                    end_date=date(2026, 11, 15),
                    parity="odd",
                    raw_text="09.11.2026-15.11.2026",
                    source_url="https://example.test/weeks",
                ),
                WeekInterval(
                    start_date=date(2026, 11, 16),
                    end_date=date(2026, 11, 22),
                    parity="even",
                    raw_text="16.11.2026-22.11.2026",
                    source_url="https://example.test/weeks",
                ),
                WeekInterval(
                    start_date=date(2026, 12, 7),
                    end_date=date(2026, 12, 13),
                    parity="odd",
                    raw_text="07.12.2026-13.12.2026",
                    source_url="https://example.test/weeks",
                ),
                WeekInterval(
                    start_date=date(2026, 12, 14),
                    end_date=date(2026, 12, 20),
                    parity="even",
                    raw_text="14.12.2026-20.12.2026",
                    source_url="https://example.test/weeks",
                ),
                WeekInterval(
                    start_date=date(2026, 12, 21),
                    end_date=date(2026, 12, 27),
                    parity="odd",
                    raw_text="21.12.2026-27.12.2026",
                    source_url="https://example.test/weeks",
                ),
            ]
        )
        session.add_all(
            [
                Lesson(
                    lesson_id="test-lesson",
                    source_file_id=SOURCE_FILE_ID,
                    source_url=SOURCE_URL,
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code=GROUP_CODE,
                    day_of_week="понедельник",
                    weekday_index=1,
                    week_parity="even",
                    pair_number=1,
                    start_time="09:00",
                    end_time="10:30",
                    subject="Математический анализ",
                    lesson_type="лекция",
                    teacher="Иванов И. И.",
                    room_raw_code="101 - К9",
                    room_normalized_code="101к9",
                    room_number="101",
                    building_number=9,
                    building_label="К9",
                    building_address="ул. Тестовая, 1",
                    address_status="адрес найден",
                    building_matched=True,
                    raw_cell_text="Математический анализ",
                ),
                Lesson(
                    lesson_id="dated-lesson-nov",
                    source_file_id=DATED_SOURCE_FILE_ID,
                    source_url=DATED_SOURCE_URL,
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code=DATED_GROUP_CODE,
                    day_of_week="Среда",
                    weekday_index=3,
                    lesson_date=date(2026, 11, 11),
                    week_parity="odd",
                    pair_number=5,
                    start_time="15:50",
                    end_time="17:20",
                    subject="Интернет вещей",
                    lesson_type="Лекции",
                    teacher="Гладышев А. Б.",
                    room_raw_code="303 - К4",
                    room_normalized_code="303к4",
                    room_number="303",
                    building_number=4,
                    building_label="№ 4",
                    building_address="ул. Советская, д.6",
                    address_status="found",
                    building_matched=True,
                    raw_cell_text="Интернет вещей (Лекции)",
                ),
                Lesson(
                    lesson_id="dated-lesson-dec",
                    source_file_id=DATED_SOURCE_FILE_ID,
                    source_url=DATED_SOURCE_URL,
                    faculty="ФИТиЭ",
                    education_level="бакалавриат",
                    group_code=DATED_GROUP_CODE,
                    day_of_week="Среда",
                    weekday_index=3,
                    lesson_date=date(2026, 12, 9),
                    week_parity="odd",
                    pair_number=5,
                    start_time="15:50",
                    end_time="17:20",
                    subject="Безопасность пользователей инфокоммуникационных технологий",
                    lesson_type="Лекции",
                    teacher="Лопатин Д. В.",
                    room_raw_code="411 - К2",
                    room_normalized_code="411к2",
                    room_number="411",
                    building_number=2,
                    building_label="№ 2",
                    building_address="Комсомольская пл., д. 5",
                    address_status="found",
                    building_matched=True,
                    raw_cell_text="Безопасность пользователей инфокоммуникационных технологий",
                ),
            ]
        )
        session.commit()
    yield
    Base.metadata.drop_all(engine)

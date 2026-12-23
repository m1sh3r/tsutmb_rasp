from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.schemas import GroupCellHalfOut, GroupCellOut, GroupViewOut, RoomOut
from backend.app.services.day_builder import _has_dated_lessons, _is_appendix_stub
from backend.app.services.parity import parity_for_date
from backend.storage.models import Group, Lesson


def _room_out(lesson: Lesson) -> RoomOut | None:
    if lesson.room_normalized_code is None and lesson.room_raw_code is None:
        return None
    return RoomOut(
        raw_code=lesson.room_raw_code,
        normalized_code=lesson.room_normalized_code,
        room_number=lesson.room_number,
        building_number=lesson.building_number,
        building_label=lesson.building_label,
        building_address=lesson.building_address,
        address_status=lesson.address_status,
        building_matched=lesson.building_matched,
    )


def _half(lesson: Lesson) -> GroupCellHalfOut:
    return GroupCellHalfOut(
        subject=lesson.subject,
        lesson_type=lesson.lesson_type,
        teacher=lesson.teacher,
        subgroup=lesson.subgroup,
        room=_room_out(lesson),
    )


def _two_week_window(session: Session, selected: date) -> tuple[date, date] | None:
    parity = parity_for_date(session, selected)
    if parity is None:
        return None
    monday = selected - timedelta(days=selected.weekday())
    if parity == "odd":
        return monday, monday + timedelta(days=12)
    return monday - timedelta(days=7), monday + timedelta(days=5)


def build_group_view(
    session: Session,
    group: Group,
    selected: date | None = None,
) -> GroupViewOut:
    stmt = (
        select(Lesson)
        .where(Lesson.group_code == group.group_code)
        .order_by(Lesson.weekday_index, Lesson.pair_number, Lesson.subgroup, Lesson.subject)
    )
    if selected is not None and _has_dated_lessons(session, group.group_code):
        window = _two_week_window(session, selected)
        if window is None:
            return GroupViewOut(
                group_code=group.group_code,
                faculty=group.faculty,
                source_url=group.source_url,
                cells=[],
            )
        start_date, end_date = window
        stmt = stmt.where(Lesson.lesson_date >= start_date).where(Lesson.lesson_date <= end_date)
    lessons = list(session.execute(stmt).scalars())
    expanded_slots = {
        (lesson.weekday_index, lesson.pair_number, lesson.week_parity)
        for lesson in lessons
        if not _is_appendix_stub(lesson)
    }
    lessons = [
        lesson
        for lesson in lessons
        if not (
            _is_appendix_stub(lesson)
            and (lesson.weekday_index, lesson.pair_number, lesson.week_parity) in expanded_slots
        )
    ]
    cells: dict[tuple[int, int], GroupCellOut] = {}
    seen: set[
        tuple[int, int, str, str, str | None, str | None, str | None, str | None]
    ] = set()
    for lesson in lessons:
        dedupe_key = (
            lesson.weekday_index,
            lesson.pair_number,
            lesson.week_parity,
            lesson.subject,
            lesson.lesson_type,
            lesson.teacher,
            lesson.subgroup,
            lesson.room_raw_code,
        )
        if dedupe_key in seen:
            continue
        seen.add(dedupe_key)
        key = (lesson.weekday_index, lesson.pair_number)
        cell = cells.get(key)
        if cell is None:
            cell = GroupCellOut(
                weekday_index=lesson.weekday_index,
                day_of_week=lesson.day_of_week,
                pair_number=lesson.pair_number,
                odd=[],
                even=[],
                both=[],
            )
            cells[key] = cell
        half = _half(lesson)
        if lesson.week_parity == "odd":
            cell.odd.append(half)
        elif lesson.week_parity == "even":
            cell.even.append(half)
        else:
            cell.both.append(half)
    ordered = [cells[key] for key in sorted(cells)]
    return GroupViewOut(
        group_code=group.group_code,
        faculty=group.faculty,
        source_url=group.source_url,
        cells=ordered,
    )
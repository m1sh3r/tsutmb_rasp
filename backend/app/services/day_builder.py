from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.schemas import DayOut, DayViewOut, LessonOut, RoomOut
from backend.app.services.parity import parity_for_date, parity_label
from backend.storage.models import Group, Lesson

WEEKDAYS_RU = {
    1: "пн",
    2: "вт",
    3: "ср",
    4: "чт",
    5: "пт",
    6: "сб",
    7: "вс",
}
DAY_NAMES_RU = {
    1: "Понедельник",
    2: "Вторник",
    3: "Среда",
    4: "Четверг",
    5: "Пятница",
    6: "Суббота",
    7: "Воскресенье",
}


def _weekday_index(d: date) -> int:
    return d.weekday() + 1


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


def _lesson_out(lesson: Lesson) -> LessonOut:
    return LessonOut(
        lesson_id=lesson.lesson_id,
        day_of_week=lesson.day_of_week,
        weekday_index=lesson.weekday_index,
        week_parity=lesson.week_parity,
        pair_number=lesson.pair_number,
        start_time=lesson.start_time,
        end_time=lesson.end_time,
        subject=lesson.subject,
        lesson_type=lesson.lesson_type,
        teacher=lesson.teacher,
        subgroup=lesson.subgroup,
        room=_room_out(lesson),
    )


def _is_appendix_stub(lesson: Lesson) -> bool:
    return (
        "*" in lesson.raw_cell_text
        and lesson.teacher is None
        and lesson.room_raw_code is None
        and lesson.subgroup is None
    )


def _drop_expanded_stubs(lessons: list[Lesson]) -> list[Lesson]:
    expanded_pairs = {lesson.pair_number for lesson in lessons if not _is_appendix_stub(lesson)}
    return [
        lesson
        for lesson in lessons
        if not (_is_appendix_stub(lesson) and lesson.pair_number in expanded_pairs)
    ]


def _dedupe(lessons: list[Lesson]) -> list[Lesson]:
    seen: set[tuple[int, str, str | None, str | None, str | None, str | None]] = set()
    result: list[Lesson] = []
    for lesson in _drop_expanded_stubs(lessons):
        key = (
            lesson.pair_number,
            lesson.subject,
            lesson.lesson_type,
            lesson.teacher,
            lesson.subgroup,
            lesson.room_raw_code,
        )
        if key in seen:
            continue
        seen.add(key)
        result.append(lesson)
    return result


def _has_dated_lessons(session: Session, group_code: str) -> bool:
    stmt = (
        select(Lesson.lesson_id)
        .where(Lesson.group_code == group_code)
        .where(Lesson.lesson_date.is_not(None))
        .limit(1)
    )
    return session.execute(stmt).first() is not None


def _lessons_for(
    session: Session,
    group_code: str,
    d: date,
    parity: str | None,
    has_dated: bool | None = None,
) -> list[Lesson]:
    if parity is None:
        return []
    weekday_index = _weekday_index(d)
    if weekday_index == 7:
        return []
    use_dated = _has_dated_lessons(session, group_code) if has_dated is None else has_dated
    if use_dated:
        stmt = (
            select(Lesson)
            .where(Lesson.group_code == group_code)
            .where(Lesson.lesson_date == d)
            .order_by(Lesson.pair_number, Lesson.subgroup)
        )
    else:
        stmt = (
            select(Lesson)
            .where(Lesson.group_code == group_code)
            .where(Lesson.lesson_date.is_(None))
            .where(Lesson.weekday_index == weekday_index)
            .where(Lesson.week_parity.in_([parity, "both"]))
            .order_by(Lesson.pair_number, Lesson.subgroup)
        )
    lessons = list(session.execute(stmt).scalars())
    return _dedupe(lessons)


def _same_time_twice(lessons: list[Lesson]) -> bool:
    seen: set[tuple[int, str | None]] = set()
    for lesson in lessons:
        key = (lesson.pair_number, lesson.subgroup)
        if key in seen:
            return True
        seen.add(key)
    return False


def _day_out(
    session: Session,
    group_code: str,
    d: date,
    has_dated: bool | None = None,
) -> DayOut:
    parity = parity_for_date(session, d)
    lessons = _lessons_for(session, group_code, d, parity, has_dated=has_dated)
    weekday_index = _weekday_index(d)
    note: str | None = None
    if weekday_index == 7 or not lessons:
        note = "пар нет"
    elif _same_time_twice(lessons):
        note = "две пары в одно время"
    return DayOut(
        date=d.isoformat(),
        weekday_index=weekday_index,
        day_of_week=DAY_NAMES_RU[weekday_index],
        parity=parity,
        parity_label=parity_label(parity),
        lessons=[_lesson_out(lesson) for lesson in lessons],
        note=note,
    )


def build_day_view(session: Session, group: Group, selected: date) -> DayViewOut:
    parity = parity_for_date(session, selected)
    has_dated = _has_dated_lessons(session, group.group_code)
    tomorrow = selected + timedelta(days=1)
    if tomorrow.weekday() == 6:
        tomorrow += timedelta(days=1)
    monday = selected - timedelta(days=selected.weekday())
    week = [
        _day_out(session, group.group_code, monday + timedelta(days=i), has_dated=has_dated)
        for i in range(6)
    ]
    return DayViewOut(
        group_code=group.group_code,
        faculty=group.faculty,
        source_url=group.source_url,
        selected_date=selected.isoformat(),
        parity=parity,
        parity_label=parity_label(parity),
        today=_day_out(session, group.group_code, selected, has_dated=has_dated),
        tomorrow=_day_out(session, group.group_code, tomorrow, has_dated=has_dated),
        week=week,
    )
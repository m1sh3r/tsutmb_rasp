from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.schemas import CalendarDayOut
from backend.app.services.day_builder import _has_dated_lessons
from backend.app.services.parity import Parity, parity_label
from backend.storage.models import Lesson, WeekInterval


def _parity_from_intervals(intervals: list[WeekInterval], target: date) -> Parity | None:
    for interval in intervals:
        if interval.start_date <= target <= interval.end_date:
            if interval.parity == "odd":
                return "odd"
            if interval.parity == "even":
                return "even"
            return None
    return None


def _active_lesson_lookup(
    session: Session,
    group_code: str,
    start: date,
    end: date,
) -> tuple[bool, set[date], set[tuple[int, str]]]:
    if _has_dated_lessons(session, group_code):
        stmt = (
            select(Lesson.lesson_date)
            .where(Lesson.group_code == group_code)
            .where(Lesson.lesson_date >= start)
            .where(Lesson.lesson_date <= end)
            .distinct()
        )
        dates = {item for item in session.execute(stmt).scalars() if item is not None}
        return True, dates, set()
    stmt_undated = (
        select(Lesson.weekday_index, Lesson.week_parity)
        .where(Lesson.group_code == group_code)
        .where(Lesson.lesson_date.is_(None))
        .distinct()
    )
    slots = {(row[0], row[1]) for row in session.execute(stmt_undated).all()}
    return False, set(), slots


def build_calendar(
    session: Session,
    start: date,
    end: date,
    group_code: str | None = None,
) -> list[CalendarDayOut]:
    intervals = list(
        session.execute(
            select(WeekInterval)
            .where(WeekInterval.end_date >= start)
            .where(WeekInterval.start_date <= end)
            .order_by(WeekInterval.start_date)
        ).scalars()
    )
    lookup: tuple[bool, set[date], set[tuple[int, str]]] | None = None
    if group_code is not None:
        lookup = _active_lesson_lookup(session, group_code, start, end)
    days: list[CalendarDayOut] = []
    current = start
    while current <= end:
        parity = _parity_from_intervals(intervals, current)
        weekday_index = current.weekday() + 1
        has_lessons: bool | None = None
        if lookup is not None:
            is_dated, active_dates, active_slots = lookup
            if parity is None or weekday_index == 7:
                has_lessons = False
            elif is_dated:
                has_lessons = current in active_dates
            else:
                has_lessons = (
                    (weekday_index, parity) in active_slots
                    or (weekday_index, "both") in active_slots
                )
        days.append(
            CalendarDayOut(
                date=current.isoformat(),
                weekday_index=weekday_index,
                parity=parity,
                parity_label=parity_label(parity),
                has_lessons=has_lessons,
            )
        )
        current += timedelta(days=1)
    return days
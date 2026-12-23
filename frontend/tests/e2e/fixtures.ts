import type {Page} from "@playwright/test";

export const GROUPS = [
  {
    deferred_cells_count: 0,
    education_level: "бакалавриат",
    faculty: "Факультет истории, мировой политики и социологии",
    faculty_slug: "history",
    group_code: "0401/3004",
    lessons_count: 24,
    source_url: "https://example.test/0401-3004.pdf",
  },
  {
    deferred_cells_count: 0,
    education_level: "бакалавриат",
    faculty: "Факультет истории, мировой политики и социологии",
    faculty_slug: "history",
    group_code: "0401/2004",
    lessons_count: 20,
    source_url: "https://example.test/0401-2004.pdf",
  },
  {
    deferred_cells_count: 1,
    education_level: "бакалавриат",
    faculty: "Факультет математики, физики и информационных технологий",
    faculty_slug: "math",
    group_code: "0402/1014",
    lessons_count: 18,
    source_url: "https://example.test/0402-1014.pdf",
  },
];

const SUBGROUP_LESSONS = [
  {
    day_of_week: "Вторник",
    end_time: "10:05",
    lesson_id: "l-sub-1",
    lesson_type: "Лаб. раб.",
    pair_number: 1,
    room: {
      address_status: "found",
      building_address: "ул. Советская, д. 6",
      building_label: "№ 4",
      building_number: 4,
      normalized_code: "303к4",
      raw_code: "303 - К4",
    },
    start_time: "08:30",
    subgroup: "1 подгруппа",
    subject: "Иностранный язык",
    teacher: "Петрова А. В.",
    week_parity: "odd",
    weekday_index: 2,
  },
  {
    day_of_week: "Вторник",
    end_time: "10:05",
    lesson_id: "l-sub-2",
    lesson_type: "Лаб. раб.",
    pair_number: 1,
    room: {
      address_status: "found",
      building_address: "ул. Советская, д. 6",
      building_label: "№ 4",
      building_number: 4,
      normalized_code: "304к4",
      raw_code: "304 - К4",
    },
    start_time: "08:30",
    subgroup: "2 подгруппа",
    subject: "Иностранный язык",
    teacher: "Сидорова Е. Н.",
    week_parity: "odd",
    weekday_index: 2,
  },
];

const GROUP_2004_LESSONS = [
  {
    day_of_week: "Вторник",
    end_time: "12:10",
    lesson_id: "l-2004-1",
    lesson_type: "Практ. раб.",
    pair_number: 2,
    room: {
      address_status: "found",
      building_address: "ул. Советская, д. 6",
      building_label: "№ 4",
      building_number: 4,
      normalized_code: "410к4",
      raw_code: "410 - К4",
    },
    start_time: "10:40",
    subgroup: null,
    subject: "Программирование баз данных",
    teacher: "Соловьев Д. С.",
    week_parity: "odd",
    weekday_index: 2,
  },
];

const WEDNESDAY_LESSONS = [
  {
    day_of_week: "Среда",
    end_time: "17:20",
    lesson_id: "l-wed-1",
    lesson_type: "Лекции",
    pair_number: 5,
    room: {
      address_status: "found",
      building_address: "Комсомольская пл., д. 5",
      building_label: "№ 2",
      building_number: 2,
      normalized_code: "411к2",
      raw_code: "411 - К2",
    },
    start_time: "15:50",
    subgroup: null,
    subject: "Безопасность пользователей",
    teacher: "Лопатин Д. В.",
    week_parity: "odd",
    weekday_index: 3,
  },
];

const MATH_LESSONS = [
  {
    day_of_week: "Вторник",
    end_time: "12:10",
    lesson_id: "l-math-1",
    lesson_type: "Лекции",
    pair_number: 2,
    room: {
      address_status: "found",
      building_address: "ул. Тестовая, 1",
      building_label: "К9",
      building_number: 9,
      normalized_code: "101к9",
      raw_code: "101 - К9",
    },
    start_time: "10:40",
    subgroup: null,
    subject: "Дискретная математика",
    teacher: "Смирнов О. П.",
    week_parity: "odd",
    weekday_index: 2,
  },
];

const DAY_NAMES = [
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
  "Воскресенье",
];

function buildCalendarDays() {
  const days = [];

  const cursor = new Date("2026-11-01T12:00:00Z");

  const end = new Date("2026-12-31T12:00:00Z");

  while (cursor <= end) {
    const iso = cursor.toISOString().slice(0, 10);

    const weekdayIndex = ((cursor.getUTCDay() + 6) % 7) + 1;

    const isEven = iso >= "2026-12-14" && iso <= "2026-12-20";

    const parity = isEven ? "even" : "odd";

    days.push({
      date: iso,
      has_lessons: iso === "2026-12-08" || iso === "2026-12-09" || iso === "2026-12-10",
      parity,
      parity_label: isEven ? "чётная неделя" : "нечётная неделя",
      weekday_index: weekdayIndex,
    });

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return days;
}

function lessonsFor(groupCode: string, dateStr: string) {
  if (groupCode === "0402/1014") return dateStr === "2026-12-08" ? MATH_LESSONS : [];

  if (groupCode === "0401/2004")
    return dateStr === "2026-12-08" ? GROUP_2004_LESSONS : [];

  if (dateStr === "2026-12-08") return SUBGROUP_LESSONS;

  if (dateStr === "2026-12-09") return WEDNESDAY_LESSONS;

  return [];
}

function buildDayPayload(groupCode: string, dateStr: string) {
  const parsed = new Date(dateStr + "T12:00:00Z");

  const weekdayIndex = ((parsed.getUTCDay() + 6) % 7) + 1;

  const isOutside = dateStr < "2026-11-01" || dateStr > "2026-12-31";

  const isEven = !isOutside && dateStr >= "2026-12-14" && dateStr <= "2026-12-20";

  let parity: "odd" | "even" | null = "odd";

  let parityLabel = "нечётная неделя";

  if (isOutside) {
    parity = null;
    parityLabel = "неделя не определена";
  } else if (isEven) {
    parity = "even";
    parityLabel = "чётная неделя";
  }

  const groupMeta = GROUPS.find((item) => item.group_code === groupCode) ?? GROUPS[0];

  const dayLessons = isOutside ? [] : lessonsFor(groupCode, dateStr);

  const today = {
    date: dateStr,
    day_of_week: DAY_NAMES[weekdayIndex - 1],
    lessons: dayLessons,
    note: weekdayIndex === 7 || dayLessons.length === 0 ? "пар нет" : null,
    parity,
    parity_label: parityLabel,
    weekday_index: weekdayIndex,
  };

  const monday = new Date(parsed);

  monday.setUTCDate(parsed.getUTCDate() - (weekdayIndex - 1));

  const week = Array.from({length: 6}, (_, offset) => {
    const current = new Date(monday);

    current.setUTCDate(monday.getUTCDate() + offset);

    const iso = current.toISOString().slice(0, 10);

    return {
      date: iso,
      day_of_week: DAY_NAMES[offset],
      lessons: isOutside ? [] : lessonsFor(groupCode, iso),
      note: null,
      parity,
      parity_label: parityLabel,
      weekday_index: offset + 1,
    };
  });

  return {
    faculty: groupMeta.faculty,
    group_code: groupCode,
    parity,
    parity_label: parityLabel,
    selected_date: dateStr,
    source_url: groupMeta.source_url,
    today,
    tomorrow: week[Math.min(weekdayIndex, 5)],
    week,
  };
}

function buildGroupGridPayload(groupCode: string, dateStr: string | null) {
  const isDec14 = dateStr === "2026-12-14";

  const groupMeta = GROUPS.find((item) => item.group_code === groupCode) ?? GROUPS[0];

  return {
    cells: [
      {
        both: [],
        day_of_week: "Вторник",
        even: isDec14
          ? [
              {
                lesson_type: "Лекции",
                room: {
                  address_status: "found",
                  building_address: "ул. Советская, д. 6",
                  building_label: "№ 4",
                  building_number: 4,
                  normalized_code: "201к4",
                  raw_code: "201 - К4",
                },
                subgroup: null,
                subject: "Архитектура сетей (14 дек)",
                teacher: "Иванов И. И.",
              },
            ]
          : [],
        odd: [
          {
            lesson_type: "Лаб. раб.",
            room: {
              address_status: "found",
              building_address: "ул. Советская, д. 6",
              building_label: "№ 4",
              building_number: 4,
              normalized_code: "303к4",
              raw_code: "303 - К4",
            },
            subgroup: "1 подгруппа",
            subject: "Иностранный язык",
            teacher: "Петрова А. В.",
          },
          {
            lesson_type: "Лаб. раб.",
            room: {
              address_status: "found",
              building_address: "ул. Советская, д. 6",
              building_label: "№ 4",
              building_number: 4,
              normalized_code: "304к4",
              raw_code: "304 - К4",
            },
            subgroup: "2 подгруппа",
            subject: "Иностранный язык",
            teacher: "Сидорова Е. Н.",
          },
        ],
        pair_number: 1,
        weekday_index: 2,
      },
    ],
    faculty: groupMeta.faculty,
    group_code: groupCode,
    source_url: groupMeta.source_url,
  };
}

function buildSearchPayload(field: string, query: string) {
  const lower = query.toLowerCase();

  const normalized = lower.replaceAll(/[\s-]+/g, "");

  const isMatch =
    (field === "subject" && lower.includes("безопасн")) ||
    (field === "teacher" && lower.includes("лопатин")) ||
    (field === "room" && normalized.includes("411к2"));

  const results = isMatch
    ? [
        {
          day_of_week: "Среда",
          end_time: "17:20",
          group_code: "0401/3004",
          pair_number: 5,
          room_raw_code: "411 - К2",
          start_time: "15:50",
          subject: "Безопасность пользователей",
          teacher: "Лопатин Д. В.",
          week_parity: "even",
          weekday_index: 3,
        },
      ]
    : [];

  return {field, query, results};
}

function buildRoomOccupancyPayload(code: string, dateStr: string) {
  const normalized = code.toLowerCase().replaceAll(/[\s-]+/g, "");

  const hasMatches = dateStr !== "2026-12-13" && dateStr !== "2026-12-15";

  let matches = [];

  if (hasMatches && normalized === "303") {
    matches = [
      {
        address_status: "found",
        building_address: "ул. Советская, д. 6",
        building_label: "№ 4",
        building_number: 4,
        lessons: [
          {
            end_time: "10:05",
            group_code: "0401/3004",
            pair_number: 1,
            start_time: "08:30",
            subject: "Иностранный язык",
          },
        ],
        room_normalized_code: "303к4",
      },
      {
        address_status: "unknown_building",
        building_address: null,
        building_label: null,
        building_number: null,
        lessons: [
          {
            end_time: "14:00",
            group_code: "0402/1014",
            pair_number: 3,
            start_time: "12:30",
            subject: "Интернет вещей",
          },
        ],
        room_normalized_code: "303технопарк",
      },
    ];
  } else if (hasMatches && normalized === "101к9") {
    matches = [
      {
        address_status: "found",
        building_address: "ул. Тестовая, 1",
        building_label: "К9",
        building_number: 9,
        lessons: [
          {
            end_time: "10:05",
            group_code: "0402/1014",
            pair_number: 1,
            start_time: "08:30",
            subject: "Математический анализ",
          },
        ],
        room_normalized_code: "101к9",
      },
    ];
  }

  return {
    input: code,
    matches,
    normalized,
  };
}

export async function setupApiMocks(page: Page) {
  const gridRequests: string[] = [];

  const searchRequests: {field: string; query: string}[] = [];

  const roomRequests: {code: string; date: string}[] = [];

  const calendarDays = buildCalendarDays();

  page.on("pageerror", (error) => {
    throw error;
  });

  page.on("response", (response) => {
    if (response.status() >= 500) {
      throw new Error(`Unexpected HTTP ${response.status()} from ${response.url()}`);
    }
  });

  await page.route("**/api/**", async (route) => {
    const requestUrl = new URL(route.request().url());

    const pathname = requestUrl.pathname.replace(/^\/api/, "");

    if (pathname === "/groups") {
      await route.fulfill({json: GROUPS});

      return;
    }

    if (pathname === "/calendar") {
      await route.fulfill({json: calendarDays});

      return;
    }

    if (pathname.startsWith("/groups/") && pathname.endsWith("/day")) {
      const encodedGroup = pathname.slice("/groups/".length, -"/day".length);

      const groupCode = decodeURIComponent(encodedGroup);

      const dateStr = requestUrl.searchParams.get("date_str") ?? "2026-12-08";

      await route.fulfill({json: buildDayPayload(groupCode, dateStr)});

      return;
    }

    if (pathname.startsWith("/groups/")) {
      const encodedGroup = pathname.slice("/groups/".length);

      const groupCode = decodeURIComponent(encodedGroup);

      const dateStr = requestUrl.searchParams.get("date_str");

      gridRequests.push(dateStr ?? "");

      await route.fulfill({json: buildGroupGridPayload(groupCode, dateStr)});

      return;
    }

    if (pathname === "/search") {
      const field = requestUrl.searchParams.get("field") ?? "subject";

      const query = requestUrl.searchParams.get("q") ?? "";

      searchRequests.push({field, query});

      await route.fulfill({json: buildSearchPayload(field, query)});

      return;
    }

    if (pathname === "/rooms/occupancy") {
      const code = requestUrl.searchParams.get("code") ?? "";

      const dateStr = requestUrl.searchParams.get("date_str") ?? "2026-12-08";

      roomRequests.push({code, date: dateStr});

      await route.fulfill({json: buildRoomOccupancyPayload(code, dateStr)});

      return;
    }

    await route.fulfill({json: {}, status: 404});
  });

  return {gridRequests, roomRequests, searchRequests};
}

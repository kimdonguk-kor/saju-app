"use strict";

const SajuCalendar = (() => {
  const firstYear = 1962;
  const lastYear = 2050;
  const dayMs = 86_400_000;
  const minuteMs = 60_000;
  const kst = 9 * 60 * minuteMs;
  const termMargin = 2 * 60 * minuteMs;
  const stems = [..."갑을병정무기경신임계"];
  const branches = [..."자축인묘진사오미신유술해"];
  const stemHanja = [..."甲乙丙丁戊己庚辛壬癸"];
  const branchHanja = [..."子丑寅卯辰巳午未申酉戌亥"];
  const stemElements = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  const branchElements = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  const elements = [..."목화토금수"];
  const terms = ["소한", "입춘", "경칩", "청명", "입하", "망종", "소서", "입추", "백로", "한로", "입동", "대설"];
  const termDays = [6, 4, 6, 5, 6, 6, 7, 8, 8, 8, 7, 7];
  const lunarData = typeof module === "object" && module.exports
    ? require("./lunar-data.js") : LUNAR_YEAR_DATA;
  const mod = (value, modulus) => ((value % modulus) + modulus) % modulus;
  const inRange = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

  function lunarMonths(year) {
    const bits = lunarData[year - firstYear];
    const leapMonth = (bits >> 12) & 15;
    const months = [];
    for (let month = 1; month <= 12; month++) {
      months.push({ month, leap: false, days: 29 + ((bits >> (12 - month)) & 1) });
      if (month === leapMonth) {
        months.push({ month, leap: true, days: 29 + ((bits >> 16) & 1) });
      }
    }
    return months;
  }

  const lunarYears = lunarData.map((_, index) => lunarMonths(firstYear + index));
  const lunarStarts = [];
  lunarStarts[2024 - firstYear] = Date.UTC(2024, 1, 10);
  const lunarYearMs = index => lunarYears[index].reduce((sum, entry) => sum + entry.days, 0) * dayMs;
  for (let i = 2024 - firstYear - 1; i >= 0; i--) {
    lunarStarts[i] = lunarStarts[i + 1] - lunarYearMs(i);
  }
  for (let i = 2024 - firstYear + 1; i < lunarData.length; i++) {
    lunarStarts[i] = lunarStarts[i - 1] + lunarYearMs(i - 1);
  }

  function inputError(field, message) {
    throw Object.assign(new RangeError(message), { field });
  }

  function birthDate({ year, month, day, calendar, leap = false }) {
    if (!inRange(year, firstYear, lastYear)) inputError("year", "1962~2050년 사이의 연도를 입력해 주세요.");
    if (!inRange(month, 1, 12)) inputError("month", "월은 1~12 사이의 숫자로 입력해 주세요.");
    if (!inRange(day, 1, 31)) inputError("day", "일은 1~31 사이의 숫자로 입력해 주세요.");
    if (calendar === "solar") {
      const stamp = Date.UTC(year, month - 1, day);
      if (new Date(stamp).getUTCDate() !== day) inputError("day", "해당 월에 없는 날짜입니다.");
      return stamp;
    }
    if (calendar !== "lunar") inputError("calendar", "양력 또는 음력을 선택해 주세요.");
    const index = year - firstYear;
    let stamp = lunarStarts[index];
    for (const entry of lunarYears[index]) {
      if (entry.month === month && entry.leap === leap) {
        if (day > entry.days) inputError("day", "해당 음력 월은 " + entry.days + "일까지입니다.");
        stamp += (day - 1) * dayMs;
        if (stamp > Date.UTC(lastYear, 11, 31)) inputError("day", "음력은 2050년 평달 11월 18일까지 지원합니다.");
        return stamp;
      }
      stamp += entry.days * dayMs;
    }
    inputError("leap", "선택한 해와 월에는 윤달이 없습니다. 평달 여부를 확인해 주세요.");
  }

  // Low-precision apparent ecliptic longitude, US Naval Observatory.
  // https://aa.usno.navy.mil/faq/sun_approx
  function sunLongitude(instant) {
    const days = (instant - Date.UTC(2000, 0, 1, 12)) / dayMs;
    const anomaly = mod(357.529 + 0.98560028 * days, 360) * Math.PI / 180;
    return mod(280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.020 * Math.sin(2 * anomaly), 360);
  }

  function termInstant(year, monthIndex) {
    const target = mod(285 + 30 * monthIndex, 360);
    const estimate = Date.UTC(year, monthIndex, termDays[monthIndex]);
    let low = estimate - 4 * dayMs;
    let high = estimate + 4 * dayMs;
    while (high - low > 1000) {
      const middle = (low + high) / 2;
      if (mod(sunLongitude(middle) - target + 180, 360) < 180) low = middle;
      else high = middle;
    }
    return (low + high) / 2;
  }

  function pillar(stem, branch) {
    return {
      stem, branch,
      name: stems[stem] + branches[branch],
      hanja: stemHanja[stem] + branchHanja[branch],
      elements: [stemElements[stem], branchElements[branch]],
    };
  }

  function periodAt(instant, boundaries) {
    const boundary = boundaries.findLast(entry => entry.instant <= instant);
    const yearIndex = boundary.cycleYear - 4;
    const yearStem = mod(yearIndex, 10);
    return {
      year: pillar(yearStem, mod(yearIndex, 12)),
      month: pillar(mod(2 * (yearStem % 5) + 2 + boundary.offset, 10), mod(2 + boundary.offset, 12)),
    };
  }

  function calculate(input) {
    const stamp = birthDate(input);
    const solar = new Date(stamp).toISOString().slice(0, 10);
    const solarYear = new Date(stamp).getUTCFullYear();
    const known = input.timeKnown === true;
    if (known && !inRange(input.hour, 0, 23)) inputError("hour", "시는 0~23 사이의 숫자로 입력해 주세요.");
    if (known && !inRange(input.minute, 0, 59)) inputError("minute", "분은 0~59 사이의 숫자로 입력해 주세요.");
    const minutes = known ? 60 * input.hour + input.minute : 0;
    const instant = stamp - kst + minutes * minuteMs;
    const start = instant - termMargin;
    const end = instant + termMargin + (known ? 0 : dayMs - 1);
    const boundaries = [{ name: "대설", instant: termInstant(solarYear - 1, 11), cycleYear: solarYear - 1, offset: 10 }];
    terms.forEach((name, index) => {
      boundaries.push({
        name, instant: termInstant(solarYear, index),
        cycleYear: solarYear - Number(index === 0), offset: mod(index - 1, 12),
      });
    });
    const before = periodAt(start, boundaries);
    const after = periodAt(end, boundaries);
    const nearTerm = boundaries.find(entry => entry.instant >= start && entry.instant <= end);
    const dayIndex = mod(Math.round((stamp - Date.UTC(2024, 1, 10)) / dayMs) + 40, 60);
    const day = pillar(dayIndex % 10, dayIndex % 12);
    const hourBranch = Math.floor((minutes + 60) / 120) % 12;
    const hour = known ? pillar(mod(2 * (day.stem % 5) + hourBranch, 10), hourBranch) : null;
    const pillars = {
      year: before.year.name === after.year.name ? before.year : null,
      month: before.month.name === after.month.name ? before.month : null,
      day,
      hour,
    };
    const counts = elements.map(() => 0);
    Object.values(pillars).forEach(value => value?.elements.forEach(element => counts[element]++));
    return { solar, pillars, counts, nearTerm: nearTerm?.name ?? null };
  }

  return { calculate, elements, termInstant };
})();

if (typeof module === "object" && module.exports) module.exports = SajuCalendar;

"use strict";

const get = id => document.getElementById(id);
const form = get("birth-form");
const unknown = get("unknown");
const leap = get("leap");
const error = get("form-error");
const resultData = get("result-data");
const resultNotice = get("result-notice");
const resultSummary = get("result-summary");
const countSummary = get("count-summary");
const elementList = get("element-list");
const pillarNodes = Object.fromEntries(
  ["year", "month", "day", "hour"].map(key => [key, get("pillar-" + key).querySelector(".pillar-value")]),
);

// Reflective prompts written for this app from the traditional stem/branch symbolism.
const stemReadings = [
  "방향을 정하고 꾸준히 뻗어나가는 이미지",
  "주변 조건에 맞춰 유연하게 자라는 이미지",
  "생각을 밖으로 드러내고 활기를 나누는 이미지",
  "한곳에 빛을 모아 세심하게 살피는 이미지",
  "흔들리는 상황에서 중심과 틀을 잡는 이미지",
  "손이 닿는 범위부터 가꾸고 돌보는 이미지",
  "기준을 세워 필요한 것을 선명하게 가르는 이미지",
  "작은 차이를 알아보고 정교하게 다듬는 이미지",
  "넓게 흐르며 여러 가능성을 이어 보는 이미지",
  "작은 변화의 조짐을 살피고 생각을 축적하는 이미지",
];
const branchPrompts = [
  "새 일을 앞두고 정보를 먼저 모으는 때가 있는지",
  "일의 속도를 늦추고 기본을 다지는 때가 있는지",
  "준비를 마치기 전에 작은 첫걸음을 떼는 때가 있는지",
  "주변 반응을 살피며 말이나 속도를 조절하는 때가 있는지",
  "흩어진 일을 크게 묶어 다시 정리하는 때가 있는지",
  "관심 있는 주제를 오래 들여다보는 때가 있는지",
  "행동하면서 생각을 정리하는 때가 있는지",
  "익숙한 자리를 손질해 편하게 만드는 때가 있는지",
  "막힌 문제 앞에서 접근 방식을 바꿔 보는 때가 있는지",
  "작업을 마친 뒤 작은 흠을 가다듬는 때가 있는지",
  "여러 선택지에서 약속이나 원칙을 기준으로 삼는 때가 있는지",
  "일을 잠시 내려두고 다른 관점에 귀를 기울이는 때가 있는지",
];
const elementThemes = ["성장과 시작", "표현과 활기", "안정과 조율", "기준과 정리", "탐색과 적응"];

function calendarType() {
  return form.elements.calendar.value;
}

function syncFields() {
  const lunar = calendarType() === "lunar";
  get("leap-field").hidden = !lunar;
  leap.disabled = !lunar;
  if (!lunar) leap.checked = false;
  get("range-help").textContent = lunar
    ? "한국 음력 1962.01.01 ~ 2050.11.18 (양 끝 평달)"
    : "양력 1962.01.01 ~ 2050.12.31";
  for (const id of ["hour", "minute"]) {
    get(id).disabled = unknown.checked;
    get(id).required = !unknown.checked;
  }
}

function clearError() {
  const invalid = form.querySelector('[aria-invalid="true"]');
  if (invalid) {
    invalid.removeAttribute("aria-invalid");
    invalid.removeAttribute("aria-describedby");
  }
  error.hidden = true;
  error.textContent = "";
}

function showError(field, message) {
  const input = get(field);
  input.setAttribute("aria-invalid", "true");
  input.setAttribute("aria-describedby", "form-error");
  error.hidden = false;
  error.textContent = message;
  input.focus();
}

function setPillar(key, value, missingReason = "") {
  const node = pillarNodes[key];
  if (value) {
    const hanja = document.createElement("strong");
    hanja.lang = "zh-Hant";
    hanja.setAttribute("aria-hidden", "true");
    hanja.textContent = value.hanja;
    const name = document.createElement("small");
    name.textContent = value.name + " · " + value.elements.map(element => SajuCalendar.elements[element]).join("·");
    node.replaceChildren(hanja, name);
  } else {
    const empty = document.createElement("span");
    empty.className = missingReason ? "pillar-status" : "placeholder";
    empty.textContent = missingReason || "—";
    if (!missingReason) empty.setAttribute("aria-hidden", "true");
    node.replaceChildren(empty);
  }
}

function clearResult() {
  Object.keys(pillarNodes).forEach(key => setPillar(key, null));
  resultSummary.textContent = "출생 정보를 입력하면 네 기둥을 읽을 수 있어요.";
  resultNotice.hidden = true;
  resultNotice.textContent = "";
  resultData.hidden = true;
  countSummary.textContent = "";
  elementList.replaceChildren();
  get("day-reading").textContent = "";
  get("element-reading").textContent = "";
}

function render(result, input) {
  const { solar, pillars, counts, nearTerm } = result;
  const name = get("name").value.trim();
  const time = input.timeKnown ? [input.hour, input.minute].map(n => String(n).padStart(2, "0")).join(":") : "시간 모름";
  const lunar = input.calendar === "lunar"
    ? "음력 " + input.year + "." + input.month + "." + input.day + (input.leap ? " 윤달 → " : " 평달 → ")
    : "";
  resultSummary.textContent = (name ? name + " · " : "") + lunar + "양력 " + solar.replaceAll("-", ".") + " · " + time;
  for (const [key, value] of Object.entries(pillars)) {
    setPillar(key, value, key === "hour" ? "시간 미상" : "절기 미확정");
  }
  const notes = [];
  if (nearTerm) {
    const pending = pillars.year ? "월주" : "연주와 월주";
    notes.push(nearTerm + " 전후 중 어느 쪽인지 판단하기 어려워 " + pending + "를 미확정으로 표시했습니다.");
  }
  if (!input.timeKnown) notes.push("시간을 모르므로 시주를 제외했습니다.");
  resultNotice.textContent = notes.join(" ");
  resultNotice.hidden = !notes.length;

  const total = counts.reduce((sum, value) => sum + value, 0);
  countSummary.textContent = "확정된 " + total + "글자의 대표 오행을 셌습니다. 막대는 전체 " + total + "글자 중 비중입니다.";
  elementList.replaceChildren(...counts.map((count, index) => {
    const row = document.createElement("li");
    row.className = "element-row";
    const label = document.createElement("span");
    label.textContent = SajuCalendar.elements[index];
    const bar = document.createElement("meter");
    bar.min = 0;
    bar.max = total;
    bar.value = count;
    bar.setAttribute("aria-hidden", "true");
    const value = document.createElement("span");
    value.textContent = count + "개";
    row.append(label, bar, value);
    return row;
  }));

  const { day } = pillars;
  get("day-reading").textContent = day.name + "일주의 일간은 " + day.name[0] + "("
    + (day.stem % 2 === 0 ? "양" : "음") + SajuCalendar.elements[day.elements[0]]
    + ")입니다. 전통적으로 " + stemReadings[day.stem]
    + "에 빗댑니다. 일지 " + day.name[1] + "의 상징에 기대어, 평소 "
    + branchPrompts[day.branch] + " 돌아볼 수 있습니다.";
  const dominant = counts.flatMap((count, index) => count === Math.max(...counts) ? [index] : []);
  const themes = dominant.map(index => SajuCalendar.elements[index] + "(" + elementThemes[index] + ")").join(", ");
  get("element-reading").textContent = "현재 명식에서 글자 수가 가장 많은 오행은 " + themes
    + "입니다. 괄호 속 전통적 주제가 평소 일하는 방식이나 반복하는 습관에 어떻게 나타나는지 가볍게 살펴보세요.";
  resultData.hidden = false;
}

function readNumber(id) {
  const value = get(id).value.trim();
  return /^\d+$/.test(value) ? Number(value) : NaN;
}

form.addEventListener("submit", event => {
  event.preventDefault();
  clearError();
  const input = {
    calendar: calendarType(),
    leap: !leap.disabled && leap.checked,
    year: readNumber("year"),
    month: readNumber("month"),
    day: readNumber("day"),
    timeKnown: !unknown.checked,
    hour: readNumber("hour"),
    minute: readNumber("minute"),
  };
  let result;
  try {
    result = SajuCalendar.calculate(input);
  } catch (failure) {
    if (!failure.field || !get(failure.field)) throw failure;
    clearResult();
    showError(failure.field, failure.message);
    return;
  }
  render(result, input);
  get("result-title").focus({ preventScroll: true });
  get("result-title").scrollIntoView({ block: "nearest" });
});

form.addEventListener("input", () => {
  syncFields();
  clearError();
  if (!resultData.hidden) clearResult();
});

form.addEventListener("reset", () => {
  // The reset event runs before the browser resets the form controls.
  setTimeout(() => {
    syncFields();
    clearError();
    clearResult();
    get("name").focus();
  }, 0);
});

document.querySelector('.topbar a').addEventListener("click", () => {
  get("method").open = true;
});
syncFields();
clearResult();

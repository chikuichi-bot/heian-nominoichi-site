(() => {
const els = {
  prev: document.getElementById("prev-month"),
  next: document.getElementById("next-month"),
  title: document.getElementById("month-title"),
  status: document.getElementById("cal-status"),
  grid: document.getElementById("cal-grid"),
};

/** @type {{date:string, organizer:string, label:string, venue:string, kind:string}[]} */
let events = [];
let year = 2026;
let month = 12;

function tokyoToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function parseYm(value) {
  const m = /^(\d{4})-(\d{2})$/.exec(value || "");
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  if (mo < 1 || mo > 12) return null;
  return { year: y, month: mo };
}

function ymKey(y, m) {
  return `${y}-${String(m).padStart(2, "0")}`;
}

function daysInMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function weekdayOf(y, m, d) {
  return new Date(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}T12:00:00+09:00`).getDay();
}

function eventsOn(iso) {
  return events.filter((ev) => ev.date === iso);
}

function monthEvents(y, m) {
  const prefix = ymKey(y, m);
  return events.filter((ev) => ev.date.startsWith(prefix));
}

function setQuery() {
  const url = new URL(window.location.href);
  url.searchParams.set("ym", ymKey(year, month));
  history.replaceState(null, "", url);
}

function isOkazakiVenue(venue) {
  return /平安神宮|岡崎公園/.test(venue || "");
}

function compactCalendar() {
  return window.matchMedia("(max-width: 760px)").matches;
}

function shortOrganizer(name) {
  const value = name || "";
  if (/マルシェドラク|marché de Raku/i.test(value)) return "ドラク";
  if (value.includes("フリマ楽")) return "フリマ楽";
  if (value.includes("うっとこ")) return "うっとこ";
  if (value.includes("デザール")) return "デザール";
  if (value.includes("わんにゃん")) return "わんにゃん";
  if (value.includes("ゆに")) return "ゆに";
  if (value.includes("MIYABI")) return "MIYABI";
  if (/noa\s*moco/i.test(value)) return "noa moco";
  if (/Qoo\s*Qoo/i.test(value)) return "Qoo Qoo";
  return value;
}

function shortVenue(venue) {
  const value = venue || "";
  if (/岡崎公園|平安神宮/.test(value)) return "岡崎";
  if (value.includes("お東さん")) return "お東さん";
  if (/zst|ゼスト/i.test(value)) return "zst";
  if (value.includes("新京極")) return "新京極";
  return value;
}

function eventBlock(ev) {
  const compact = compactCalendar();
  const wrap = document.createElement("div");
  wrap.className =
    "cal-event" +
    (ev.kind === "running" ? " is-running" : "") +
    (isOkazakiVenue(ev.venue) ? " is-okazaki" : "");
  wrap.title = [ev.organizer, ev.label && ev.label !== ev.organizer ? ev.label : "", ev.venue]
    .filter(Boolean)
    .join(" / ");
  const org = document.createElement("span");
  org.className = "cal-org";
  org.textContent = compact ? shortOrganizer(ev.organizer) : ev.organizer;
  wrap.appendChild(org);
  if (ev.kind === "running") {
    const kind = document.createElement("span");
    kind.className = "cal-kind";
    kind.textContent = compact ? "ラン" : "うっとこランニング";
    wrap.appendChild(kind);
  } else if (ev.label && ev.label !== ev.organizer) {
    const kind = document.createElement("span");
    kind.className = "cal-kind";
    kind.textContent = ev.label;
    wrap.appendChild(kind);
  }
  const venue = document.createElement("span");
  venue.className = "cal-venue";
  venue.textContent = compact ? shortVenue(ev.venue) : ev.venue;
  wrap.appendChild(venue);
  return wrap;
}

function render() {
  const today = tokyoToday();
  els.title.textContent = `${year}年${month}月`;
  const inMonth = monthEvents(year, month);
  els.status.textContent = inMonth.length
    ? `開催 ${inMonth.length}件`
    : "この月の開催はありません";

  const firstWeekday = weekdayOf(year, month, 1);
  const dim = daysInMonth(year, month);
  const prevDim = daysInMonth(month === 1 ? year - 1 : year, month === 1 ? 12 : month - 1);
  const cells = [];

  for (let i = 0; i < firstWeekday; i += 1) {
    const d = prevDim - firstWeekday + 1 + i;
    cells.push({ day: d, out: true, iso: null });
  }
  for (let d = 1; d <= dim; d += 1) {
    const iso = `${ymKey(year, month)}-${String(d).padStart(2, "0")}`;
    cells.push({ day: d, out: false, iso });
  }
  while (cells.length % 7 !== 0) {
    const d = cells.length - firstWeekday - dim + 1;
    cells.push({ day: d, out: true, iso: null });
  }

  els.grid.replaceChildren();
  for (const cell of cells) {
    const el = document.createElement("div");
    el.className = "cal-cell" + (cell.out ? " is-out" : "") + (cell.iso === today ? " is-today" : "");
    el.setAttribute("role", "gridcell");
    const num = document.createElement("span");
    num.className = "cal-daynum";
    num.textContent = String(cell.day);
    el.appendChild(num);
    if (cell.iso) {
      const dayEvents = eventsOn(cell.iso);
      if (dayEvents.length) {
        el.classList.add("has-event");
        const mark = document.createElement("span");
        mark.className = "cal-mark";
        mark.textContent = dayEvents.length > 1 ? `${dayEvents.length}件` : "開催";
        el.appendChild(mark);
      }
      for (const ev of dayEvents) {
        el.appendChild(eventBlock(ev));
      }
    }
    els.grid.appendChild(el);
  }

  setQuery();
}

function shiftMonth(delta) {
  month += delta;
  if (month < 1) {
    month = 12;
    year -= 1;
  } else if (month > 12) {
    month = 1;
    year += 1;
  }
  render();
}

async function boot() {
  if (!els.prev || !els.next || !els.title || !els.status || !els.grid) return;
  const fromQuery = parseYm(new URL(window.location.href).searchParams.get("ym"));
  if (fromQuery) {
    year = fromQuery.year;
    month = fromQuery.month;
  } else {
    const today = tokyoToday();
    year = Number(today.slice(0, 4));
    month = Number(today.slice(5, 7));
  }

  els.prev.addEventListener("click", () => shiftMonth(-1));
  els.next.addEventListener("click", () => shiftMonth(1));
  window.matchMedia("(max-width: 760px)").addEventListener("change", () => {
    if (events.length) render();
  });

  try {
    const res = await fetch("./data/calendar.json?v=calpage11");
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    events = Array.isArray(data.events) ? data.events : [];
    events.sort((a, b) => a.date.localeCompare(b.date) || a.organizer.localeCompare(b.organizer, "ja"));
    render();
  } catch (err) {
    els.status.textContent = "開催データを読み込めませんでした";
  }
}

boot();
})();

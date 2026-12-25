const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const VENUE_SHORT = {
  sando: "参道",
  ohigashi: "お東さん",
  zst: "zst",
};

const state = {
  query: "",
  repeatOnly: false,
  crossOnly: false,
  orgId: "all",
  venueId: "all",
};

const els = {
  orgFilter: document.getElementById("org-filter"),
  venueFilter: document.getElementById("venue-filter"),
  search: document.getElementById("search"),
  repeatOnly: document.getElementById("repeat-only"),
  crossOnly: document.getElementById("cross-only"),
  resultCount: document.getElementById("result-count"),
  orgNames: document.getElementById("org-names"),
  sheetHead: document.querySelector("#sheet thead"),
  sheetBody: document.querySelector("#sheet tbody"),
  countChart: document.getElementById("count-chart-body"),
};

const PIE_FILLS = ["#111111", "#4a4a4a", "#7a7a7a", "#b0b0b0", "#d0d0d0", "#ececec"];

/** @type {any} */
let data = null;
/** @type {Record<string, any>} */
let eventById = {};
/** @type {Record<string, any>} */
let orgById = {};

function formatDate(iso) {
  const d = new Date(`${iso}T12:00:00+09:00`);
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS[d.getDay()]})`;
}

function eventHasPlacement(eventId) {
  return data.vendors.some((vendor) =>
    vendor.appearances.some((a) => a.eventId === eventId && boothLabel(a))
  );
}

function placementEventIds() {
  return new Set(
    data.events
      .filter((ev) => ev.hidden !== true && ev.hasBoothList === true && eventHasPlacement(ev.id))
      .map((ev) => ev.id)
  );
}

/** Show a roster event when it has booth numbers, or when hiding it would leave a vendor with no visible attendance. */
function eventNeededForCount(ev) {
  if (ev.hidden === true || ev.hasBoothList !== true) return false;
  if (eventHasPlacement(ev.id)) return true;
  const placed = placementEventIds();
  return data.vendors.some((vendor) => {
    const attended = vendor.appearances.some((a) => a.eventId === ev.id);
    if (!attended) return false;
    return !vendor.appearances.some((a) => placed.has(a.eventId));
  });
}

/** Appearances on events that remain in the table count. */
function confirmedAppearances(vendor) {
  return vendor.appearances.filter((a) => eventNeededForCount(eventById[a.eventId] || {}));
}

function appearanceCount(vendor) {
  return confirmedAppearances(vendor).length;
}

function distinctOrgCount(vendor) {
  const ids = new Set();
  for (const a of confirmedAppearances(vendor)) {
    const ev = eventById[a.eventId];
    if (ev?.orgId) ids.add(ev.orgId);
  }
  return ids.size;
}

function visibleEvents() {
  return data.events.filter((ev) => {
    if (!eventNeededForCount(ev)) return false;
    if (state.orgId !== "all" && ev.orgId !== state.orgId) return false;
    if (state.venueId !== "all" && ev.venueId !== state.venueId) return false;
    return true;
  });
}

/** Events whose exhibitor list/map is known — only these affect 回数/率. */
function knownEvents(events) {
  return events.filter((ev) => eventNeededForCount(ev));
}

/** Confirmed appearances within known (名簿あり) events only. */
function knownHitCount(vendor, known) {
  const ids = new Set(known.map((e) => e.id));
  return vendor.appearances.filter((a) => ids.has(a.eventId)).length;
}

function ratePercent(hits, total) {
  if (!total) return null;
  return Math.round((hits / total) * 1000) / 10;
}

function matchesFilters(vendor) {
  const q = state.query.trim().toLowerCase();
  if (q) {
    const hay = [vendor.name, ...(vendor.aliases || [])].join(" ").toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (state.repeatOnly && appearanceCount(vendor) < 2) return false;
  if (state.crossOnly && distinctOrgCount(vendor) < 2) return false;

  if (state.orgId !== "all" || state.venueId !== "all") {
    const hit = confirmedAppearances(vendor).some((a) => {
      const ev = eventById[a.eventId];
      if (!ev) return false;
      if (state.orgId !== "all" && ev.orgId !== state.orgId) return false;
      if (state.venueId !== "all" && ev.venueId !== state.venueId) return false;
      return true;
    });
    if (!hit) return false;
  }
  return true;
}

function sortedVendors(events) {
  const known = knownEvents(events);
  return data.vendors
    .filter(matchesFilters)
    .slice()
    .sort((a, b) => {
      const hitA = knownHitCount(a, known);
      const hitB = knownHitCount(b, known);
      const rateA = ratePercent(hitA, known.length) ?? -1;
      const rateB = ratePercent(hitB, known.length) ?? -1;
      if (rateB !== rateA) return rateB - rateA;
      if (hitB !== hitA) return hitB - hitA;
      return a.name.localeCompare(b.name, "ja");
    });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function boothLabel(appearance) {
  return (appearance?.boothNumber || appearance?.booth || "").trim();
}

function cellTitle(vendor, event, appearance) {
  const org = orgById[event.orgId];
  const venue = VENUE_SHORT[event.venueId] || "";
  const parts = [vendor.name, formatDate(event.date), org?.name || org?.short || event.label, venue];
  const booth = boothLabel(appearance);
  if (booth) parts.push(booth);
  if (appearance.boothSlots != null) parts.push(`${appearance.boothSlots}枠`);
  if (appearance.note) parts.push(appearance.note);
  return parts.join(" · ");
}

function cellFor(vendor, event) {
  const appearance = vendor.appearances.find((a) => a.eventId === event.id);
  const venueClass = `venue-${escapeHtml(event.venueId)}`;
  if (!appearance) {
    return `<td class="cell-empty ${venueClass}" aria-label="なし"></td>`;
  }
  const booth = boothLabel(appearance);
  const venueShort = VENUE_SHORT[event.venueId] || "";
  const detail = booth
    ? `<span class="booth">${escapeHtml(booth)}</span>`
    : `<span class="venue">${escapeHtml(venueShort)}</span>`;
  return `<td class="${venueClass}${booth ? " cell-booth" : ""}" title="${escapeHtml(
    cellTitle(vendor, event, appearance)
  )}">
    <span class="cell-mark ${venueClass}">●${detail}</span>
  </td>`;
}

function orgDisplayName(org) {
  return org?.name || org?.short || "";
}

/** Stable group number from org.id (JSON `number`). */
function orgNumber(org) {
  const n = org?.number;
  return Number.isFinite(n) && n > 0 ? n : null;
}

function orgNumberLabel(org) {
  const n = orgNumber(org);
  return n == null ? "" : String(n);
}

function instagramProfileUrl(handle) {
  const h = String(handle || "")
    .trim()
    .replace(/^@/, "");
  if (!h) return "";
  return `https://www.instagram.com/${encodeURIComponent(h)}/`;
}

function externalLink(href, label, className) {
  if (!href) return escapeHtml(label);
  return `<a class="${className}" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
    label
  )}</a>`;
}

function orgRepresentativeLine(org) {
  const person = (org?.representative || "").trim();
  if (!person) return "";
  const role = (org.representativeRole || "").trim() || "代表";
  return `${role}：${person}`;
}

function fillOrgNames() {
  if (!els.orgNames) return;
  els.orgNames.innerHTML = data.organizations
    .slice()
    .sort((a, b) => (orgNumber(a) ?? 999) - (orgNumber(b) ?? 999))
    .map((org) => {
      const name = orgDisplayName(org);
      const num = orgNumberLabel(org);
      const handleHtml = (org.handles || [])
        .map((h) => externalLink(instagramProfileUrl(h), `@${h}`, "org-ig"))
        .join(" · ");
      const rep = orgRepresentativeLine(org);
      const metaParts = [];
      if (rep) metaParts.push(escapeHtml(rep));
      if (handleHtml) metaParts.push(handleHtml);
      return `<li>
        <span class="org-name">${
          num ? `<span class="org-num" aria-label="団体番号">${escapeHtml(num)}</span> ` : ""
        }${escapeHtml(name)}</span>
        ${metaParts.length ? `<span class="org-meta">${metaParts.join(" · ")}</span>` : ""}
      </li>`;
    })
    .join("");
}

/** Prefer Instagram; otherwise first vendor.links URL. No invention. */
function vendorPrimaryUrl(vendor) {
  const links = vendor.links || [];
  const ig = links.find(
    (l) =>
      (l.kind || "").toLowerCase() === "instagram" ||
      /instagram\.com/i.test(l.url || "")
  );
  if (ig?.url) return ig.url;
  if (vendor.instagram) return instagramProfileUrl(vendor.instagram);
  if (vendor.handle) return instagramProfileUrl(vendor.handle);
  const first = links.find((l) => l.url);
  return first?.url || "";
}

function fillFilters() {
  for (const org of data.organizations
    .slice()
    .sort((a, b) => (orgNumber(a) ?? 999) - (orgNumber(b) ?? 999))) {
    if (org.id === "kcl") continue;
    const opt = document.createElement("option");
    opt.value = org.id;
    const num = orgNumberLabel(org);
    opt.textContent = num ? `${num} ${orgDisplayName(org)}` : orgDisplayName(org);
    els.orgFilter.appendChild(opt);
  }
  for (const venue of data.venues) {
    const opt = document.createElement("option");
    opt.value = venue.id;
    opt.textContent = venue.name;
    els.venueFilter.appendChild(opt);
  }
}

function renderSheet() {
  const events = visibleEvents();
  const known = knownEvents(events);
  const vendors = sortedVendors(events);
  const denom = known.length;
  els.resultCount.textContent = `${vendors.length} 件`;

  els.sheetHead.innerHTML = `<tr>
    <th scope="col" class="col-vendor">出店者</th>
    <th scope="col" class="col-stat sticky-stat" title="名簿・配置図で確認できた出店回数">回数</th>
    <th scope="col" class="col-stat sticky-stat sticky-rate" title="回数 ÷ 名簿ありイベント数">率</th>
    ${events
      .map((ev) => {
        const org = orgById[ev.orgId];
        const orgName = orgDisplayName(org);
        const eventName = ev.label || orgName;
        const sameTitle = eventName === orgName;
        const num = orgNumberLabel(org);
        const venueLine = [VENUE_SHORT[ev.venueId] || "", ev.hasBoothList ? "" : "未収録"]
          .filter(Boolean)
          .join(" · ");
        return `<th scope="col" class="col-head venue-${escapeHtml(ev.venueId)}${
          ev.hasBoothList ? "" : " col-unknown"
        }">
          <span class="o">${
            num ? `<span class="org-num">${escapeHtml(num)}</span> ` : ""
          }${escapeHtml(orgName)}</span>
          ${sameTitle ? "" : `<span class="e">${escapeHtml(eventName)}</span>`}
          <span class="d">${escapeHtml(formatDate(ev.date))}</span>
          <span class="v">${escapeHtml(venueLine)}</span>
        </th>`;
      })
      .join("")}
  </tr>`;

  els.sheetBody.innerHTML = vendors
    .map((vendor) => {
      const hits = knownHitCount(vendor, known);
      const rate = ratePercent(hits, denom);
      const rateText = rate == null ? "—" : `${rate}%`;
      const href = vendorPrimaryUrl(vendor);
      const nameHtml = href
        ? externalLink(href, vendor.name, "vendor-name vendor-link")
        : `<span class="vendor-name">${escapeHtml(vendor.name)}</span>`;
      return `<tr>
        <th scope="row" class="col-vendor">
          ${nameHtml}
        </th>
        <td class="col-stat sticky-stat">${hits}</td>
        <td class="col-stat sticky-stat sticky-rate">${rateText}</td>
        ${events.map((ev) => cellFor(vendor, ev)).join("")}
      </tr>`;
    })
    .join("");

  renderCountChart(vendors, known);
}

function sharePercent(count, total) {
  if (!total) return 0;
  return Math.round((count / total) * 1000) / 10;
}

function polarPoint(cx, cy, radius, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(rad), cy + radius * Math.sin(rad)];
}

function pieSlicePath(cx, cy, radius, startAngle, endAngle) {
  const sweep = endAngle - startAngle;
  if (sweep >= 359.999) {
    return `M ${cx} ${cy - radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy + radius} A ${radius} ${radius} 0 1 1 ${cx} ${cy - radius} Z`;
  }
  const [x1, y1] = polarPoint(cx, cy, radius, startAngle);
  const [x2, y2] = polarPoint(cx, cy, radius, endAngle);
  const large = sweep > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`;
}

function countBuckets(vendors, known) {
  const counts = new Map();
  for (const vendor of vendors) {
    const hits = knownHitCount(vendor, known);
    counts.set(hits, (counts.get(hits) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([hits, vendorsAtCount]) => ({ hits, vendors: vendorsAtCount }));
}

function renderCountChart(vendors, known) {
  if (!els.countChart) return;
  const total = vendors.length;
  if (!total) {
    els.countChart.innerHTML = `<p class="count-chart-empty">表示中の出店者はいません</p>`;
    return;
  }

  const buckets = countBuckets(vendors, known);
  const cx = 430;
  const cy = 190;
  const radius = 112;
  let angle = 0;
  const slices = [];
  const labels = [];
  const singleSlice = buckets.length === 1;

  buckets.forEach((bucket, index) => {
    const sweep = (bucket.vendors / total) * 360;
    const start = angle;
    const end = angle + sweep;
    const mid = start + sweep / 2;
    const fill = PIE_FILLS[index % PIE_FILLS.length];
    const percent = sharePercent(bucket.vendors, total);
    const label = `${bucket.hits}回 · ${bucket.vendors}人 · ${percent}%`;
    slices.push(
      `<path class="count-slice" d="${pieSlicePath(cx, cy, radius, start, end)}" fill="${fill}" data-hits="${bucket.hits}" data-vendors="${bucket.vendors}" data-percent="${percent}">
        <title>${escapeHtml(label)}</title>
      </path>`
    );

    if (singleSlice) {
      labels.push(
        `<text class="count-label" x="${cx + radius + 18}" y="${cy}" text-anchor="start" dominant-baseline="middle">${escapeHtml(
          label
        )}</text>`
      );
    } else {
      const [lx, ly] = polarPoint(cx, cy, radius + 26, mid);
      const [ix, iy] = polarPoint(cx, cy, radius + 8, mid);
      const anchor = lx >= cx ? "start" : "end";
      const textX = lx >= cx ? lx + 6 : lx - 6;
      labels.push(
        `<line class="count-leader" x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${lx.toFixed(1)}" y2="${ly.toFixed(1)}"></line>
         <text class="count-label" x="${textX.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle">${escapeHtml(
           label
         )}</text>`
      );
    }
    angle = end;
  });

  const legend = buckets
    .map((bucket, index) => {
      const percent = sharePercent(bucket.vendors, total);
      const fill = PIE_FILLS[index % PIE_FILLS.length];
      return `<li>
        <span class="count-swatch" style="background:${fill}"></span>
        <span>${bucket.hits}回 · ${bucket.vendors}人 · ${percent}%</span>
      </li>`;
    })
    .join("");

  els.countChart.innerHTML = `
    <svg class="count-pie" viewBox="0 0 860 380" role="img" aria-label="表示中の出店者の回数の割合">
      ${slices.join("")}
      ${labels.join("")}
    </svg>
    <ul class="count-legend">${legend}</ul>
    <p class="count-chart-total">表示中 ${total} 人</p>
  `;
}

function bind() {
  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    renderSheet();
  });
  els.repeatOnly.addEventListener("change", () => {
    state.repeatOnly = els.repeatOnly.checked;
    renderSheet();
  });
  els.crossOnly.addEventListener("change", () => {
    state.crossOnly = els.crossOnly.checked;
    renderSheet();
  });
  els.orgFilter.addEventListener("change", () => {
    state.orgId = els.orgFilter.value;
    renderSheet();
  });
  els.venueFilter.addEventListener("change", () => {
    state.venueId = els.venueFilter.value;
    renderSheet();
  });
}

async function main() {
  const res = await fetch("./data/overlap.json?v=calpage11");
  if (!res.ok) {
    els.resultCount.textContent = "読込失敗";
    return;
  }
  data = await res.json();
  eventById = Object.fromEntries(data.events.map((e) => [e.id, e]));
  orgById = Object.fromEntries(data.organizations.map((o) => [o.id, o]));
  fillOrgNames();
  fillFilters();
  bind();
  renderSheet();
}

main();

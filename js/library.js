import { entriesToMarkdown, renderMarkdown } from "./parser.js";

const cache = {
  spells: [],
  items: [],
  feats: [],
  races: [],
  backgrounds: []
};

const loadedTabs = new Set();
let manifest = null;
let currentTab = "spells";
let selectedItem = null;
let onAddCallback = null;

async function ensureManifest() {
  if (manifest) return manifest;
  try {
    const res = await fetch("data/manifest.json");
    if (res.ok) {
      manifest = await res.json();
      return manifest;
    }
  } catch (e) {}
  manifest = { spells: [], items: [], feats: [], races: [], backgrounds: [] };
  return manifest;
}

function normalizeJsonData(json, fallbackTab) {
  if (json.spell) cache.spells.push(...json.spell);
  if (json.item) cache.items.push(...json.item);
  if (json.baseitem) cache.items.push(...json.baseitem);
  if (json.feat) cache.feats.push(...json.feat);
  if (json.race) cache.races.push(...json.race);
  if (json.background) cache.backgrounds.push(...json.background);
  if (Array.isArray(json) && fallbackTab && cache[fallbackTab]) {
    cache[fallbackTab].push(...json);
  }
}

export async function loadTabData(tab) {
  const statusEl = document.getElementById("libStatus");
  if (loadedTabs.has(tab)) {
    updateSourceFilter();
    renderList();
    return;
  }

  const m = await ensureManifest();
  const files = m[tab] || [];
  if (files.length === 0 && cache[tab].length === 0) {
    statusEl.textContent = `Chưa có file JSON cho mục ${tab} trong data/manifest.json. Bạn có thể thêm file vào thư mục data/ hoặc bấm "+ Nạp JSON từ máy".`;
    updateSourceFilter();
    renderList();
    return;
  }

  statusEl.textContent = `Đang tải ${files.length} file JSON cho ${tab}...`;
  let okCount = 0;
  for (const path of files) {
    try {
      const res = await fetch(`data/${path}`);
      if (res.ok) {
        const json = await res.json();
        normalizeJsonData(json, tab);
        okCount++;
      }
    } catch (e) {}
  }
  loadedTabs.add(tab);
  statusEl.textContent = `Đã nạp ${cache[tab].length} mục (${okCount}/${files.length} file từ thư mục data/).`;
  updateSourceFilter();
  renderList();
}

function formatTime(timeArr) {
  if (!Array.isArray(timeArr) || !timeArr.length) return "";
  const t = timeArr[0];
  return `${t.number || 1} ${t.unit || ""}`.trim();
}

function formatRange(r) {
  if (!r) return "";
  if (r.type === "point" && r.distance) {
    if (r.distance.amount) return `${r.distance.amount} ${r.distance.type}`;
    return r.distance.type || "";
  }
  return r.type || "";
}

function formatDuration(dArr) {
  if (!Array.isArray(dArr) || !dArr.length) return { text: "", conc: false };
  const d = dArr[0];
  const conc = Boolean(d.concentration);
  if (d.type === "instant") return { text: "Instantaneous", conc };
  if (d.type === "timed" && d.duration) {
    return { text: `${conc ? "Concentration, up to " : ""}${d.duration.amount} ${d.duration.type}`, conc };
  }
  return { text: d.type || "", conc };
}

function formatComponents(c) {
  if (!c) return { text: "", m: false };
  const parts = [];
  if (c.v) parts.push("V");
  if (c.s) parts.push("S");
  if (c.m) parts.push(typeof c.m === "string" ? `M (${c.m})` : (c.m.text ? `M (${c.m.text})` : "M"));
  return { text: parts.join(", "), m: Boolean(c.m) };
}

function itemToMarkdown(item, tab) {
  if (tab === "spells") {
    const dur = formatDuration(item.duration);
    const comp = formatComponents(item.components);
    const lines = [
      `### ${item.name} (${item.source || ""})`,
      `- **Level:** ${item.level === 0 ? "Cantrip" : "Level " + item.level}`,
      `- **Casting Time:** ${formatTime(item.time)}`,
      `- **Range:** ${formatRange(item.range)}`,
      `- **Components:** ${comp.text}`,
      `- **Duration:** ${dur.text}`,
      "",
      entriesToMarkdown(item.entries)
    ];
    if (item.entriesHigherLevel) {
      lines.push("", entriesToMarkdown(item.entriesHigherLevel));
    }
    return lines.join("\n");
  }
  const lines = [`### ${item.name} (${item.source || ""})`];
  if (item.dmg1) lines.push(`- **Damage:** {@damage ${item.dmg1}} ${item.dmgType || ""}`);
  if (item.ac) lines.push(`- **AC:** ${item.ac}`);
  if (item.rarity && item.rarity !== "none") lines.push(`- **Rarity:** ${item.rarity}`);
  if (item.entries) lines.push("", entriesToMarkdown(item.entries));
  return lines.join("\n");
}

function updateSourceFilter() {
  const select = document.getElementById("libSourceFilter");
  const sources = [...new Set(cache[currentTab].map(x => x.source).filter(Boolean))].sort();
  select.innerHTML = `<option value="">Tất cả Source</option>` + sources.map(s => `<option value="${s}">${s}</option>`).join("");
}

function getFiltered() {
  const q = document.getElementById("libSearch").value.trim().toLowerCase();
  const src = document.getElementById("libSourceFilter").value;
  const lv = document.getElementById("libLevelFilter").value;
  const conc = document.getElementById("libConcFilter").checked;
  const ritual = document.getElementById("libRitualFilter").checked;

  return cache[currentTab].filter(item => {
    if (q && !(item.name || "").toLowerCase().includes(q)) return false;
    if (src && item.source !== src) return false;
    if (currentTab === "spells") {
      if (lv !== "" && String(item.level) !== lv) return false;
      if (conc && !formatDuration(item.duration).conc) return false;
      if (ritual && !(item.meta && item.meta.ritual)) return false;
    }
    return true;
  }).slice(0, 200);
}

function renderList() {
  const listEl = document.getElementById("libList");
  const items = getFiltered();
  if (!items.length) {
    listEl.innerHTML = `<div class="lib-empty">Không tìm thấy kết quả phù hợp.</div>`;
    return;
  }
  listEl.innerHTML = "";
  items.forEach(item => {
    const div = document.createElement("div");
    div.className = "lib-item" + (selectedItem === item ? " active" : "");
    const meta = currentTab === "spells"
      ? `Lv.${item.level} • ${item.source || ""}`
      : `${item.source || ""}`;
    div.innerHTML = `<span class="lib-item-name">${item.name}</span><span class="lib-item-meta">${meta}</span>`;
    div.addEventListener("click", () => {
      selectedItem = item;
      renderList();
      renderPreview(item);
    });
    listEl.appendChild(div);
  });
}

function renderPreview(item) {
  const box = document.getElementById("libPreview");
  const md = itemToMarkdown(item, currentTab);
  box.innerHTML = `
    <div class="lib-preview-head">
      <div>
        <h4>${item.name}</h4>
        <div class="lib-item-meta">${item.source || ""}</div>
      </div>
      <button type="button" id="btnAddLibItem" class="btn btn-green">+ Thêm vào Sheet</button>
    </div>
    <div class="md-view">${renderMarkdown(md, false)}</div>
  `;
  document.getElementById("btnAddLibItem").addEventListener("click", () => {
    if (onAddCallback) {
      onAddCallback(currentTab, item, md, {
        time: formatTime(item.time),
        range: formatRange(item.range),
        conc: formatDuration(item.duration).conc,
        ritual: Boolean(item.meta && item.meta.ritual),
        mat: formatComponents(item.components).m
      });
    }
  });
}

export function initLibrary(onAdd) {
  onAddCallback = onAdd;

  document.querySelectorAll("[data-lib-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-lib-tab]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentTab = btn.dataset.libTab;
      selectedItem = null;
      document.querySelectorAll(".spell-only-filter").forEach(el => {
        el.classList.toggle("hidden", currentTab !== "spells");
      });
      document.getElementById("libPreview").innerHTML = `<div class="lib-empty">Chọn một mục bên trái để xem chi tiết.</div>`;
      loadTabData(currentTab);
    });
  });

  ["libSearch", "libSourceFilter", "libLevelFilter", "libConcFilter", "libRitualFilter"].forEach(id => {
    document.getElementById(id).addEventListener("input", renderList);
    document.getElementById(id).addEventListener("change", renderList);
  });

  document.getElementById("btnUploadLocalJson").addEventListener("click", () => {
    document.getElementById("localLibInput").click();
  });

  document.getElementById("localLibInput").addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    let count = 0;
    for (const file of files) {
      try {
        const text = await file.text();
        normalizeJsonData(JSON.parse(text), currentTab);
        count++;
      } catch (err) {}
    }
    document.getElementById("libStatus").textContent = `Đã nạp thêm ${count} file từ máy. Tổng mục ${currentTab}: ${cache[currentTab].length}.`;
    updateSourceFilter();
    renderList();
    e.target.value = "";
  });
}

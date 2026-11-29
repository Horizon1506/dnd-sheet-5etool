import {
  createDefaultCharacter,
  loadAllCharacters,
  saveAllCharacters,
  getActiveCharId,
  downloadJson
} from "./storage.js";
import {
  ABILITIES,
  calcMod,
  fmtMod,
  calcProfBonus,
  calcArmorClass,
  calcTotalGp
} from "./calc.js";
import { rollD20, rollFormula, getDiceHistory } from "./dice.js";
import { renderMarkdown } from "./parser.js";
import { initLibrary, loadTabData } from "./library.js";

let characters = loadAllCharacters();
let activeId = getActiveCharId(characters);
let globalMdEdit = false;
let activeSpellIdx = -1;

function getChar() {
  return characters.find(c => c.id === activeId) || characters[0];
}

function persist() {
  saveAllCharacters(characters, activeId);
  renderCharSelect();
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add("hidden"), 2500);
}

function getRollMode() {
  const checked = document.querySelector('input[name="rollMode"]:checked');
  return checked ? checked.value : "normal";
}

function showDiceResult(res) {
  if (!res) return;
  const box = document.getElementById("diceResultBox");
  const natCls = res.nat === "nat20" ? "dice-nat20" : res.nat === "nat1" ? "dice-nat1" : "";
  box.innerHTML = `<div>${res.label}</div><div class="dice-total ${natCls}">${res.total}</div><div>${res.detail}</div>`;
  document.getElementById("diceHistory").innerHTML = getDiceHistory().map(h => `<div>• ${h}</div>`).join("");
  document.getElementById("diceModal").classList.remove("hidden");
}

function buildAbilitiesUI() {
  const container = document.getElementById("abilitiesContainer");
  container.innerHTML = "";
  for (const ab of ABILITIES) {
    const card = document.createElement("div");
    card.className = "gold-box ability-card";
    card.innerHTML = `
      <div class="box-title">${ab.label}</div>
      <div class="ability-top">
        <div class="mod-circle" data-ab-mod="${ab.key}" title="Chạm để tung ${ab.label}">+0</div>
        <div class="score-box">
          <input type="number" data-ab-score="${ab.key}" value="10">
          <span>SCORE</span>
        </div>
      </div>
      <div class="skill-list">
        <div class="skill-row is-save">
          <span class="prof-dot" data-save-dot="${ab.key}" data-state="0"></span>
          <span class="skill-val" data-save-val="${ab.key}">+0</span>
          <span class="skill-name" data-save-roll="${ab.key}">Saving Throw</span>
        </div>
        ${ab.skills.map(sk => `
          <div class="skill-row">
            <span class="prof-dot" data-skill-dot="${sk.key}" data-state="0"></span>
            <span class="skill-val" data-skill-val="${sk.key}">+0</span>
            <span class="skill-name" data-skill-roll="${sk.key}">${sk.label}</span>
          </div>
        `).join("")}
      </div>
    `;
    container.appendChild(card);
  }
}

function buildSpellSlotsUI() {
  const grid = document.getElementById("spellSlotsGrid");
  grid.innerHTML = "";
  for (let i = 0; i < 9; i++) {
    const item = document.createElement("div");
    item.className = "slot-item";
    item.innerHTML = `
      <span class="slot-lvl">LV ${i + 1}</span>
      <input type="number" min="0" max="4" class="slot-total" data-slot-total="${i}" value="0">
      <div class="slot-checks">
        ${[0, 1, 2, 3].map(j => `
          <label class="diamond-check">
            <input type="checkbox" data-slot-used="${i}-${j}">
            <span class="diamond"></span>
          </label>
        `).join("")}
      </div>
    `;
    grid.appendChild(item);
  }
}

function renderCharSelect() {
  const sel = document.getElementById("charSelect");
  sel.innerHTML = characters.map(c => {
    const label = `${c.name || "Chưa đặt tên"} (${c.charClass || "Class"} Lv.${c.level || 1})`;
    return `<option value="${c.id}" ${c.id === activeId ? "selected" : ""}>${label}</option>`;
  }).join("");
}

function renderWeapons() {
  const char = getChar();
  const tbody = document.getElementById("weaponsBody");
  tbody.innerHTML = "";
  char.weapons.forEach((w, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input type="text" value="${w.name || ""}" data-w-idx="${idx}" data-w-k="name" placeholder="Tên vũ khí..."></td>
      <td><input type="text" value="${w.atk || ""}" data-w-idx="${idx}" data-w-k="atk" placeholder="+5"></td>
      <td><input type="text" value="${w.dmg || ""}" data-w-idx="${idx}" data-w-k="dmg" placeholder="1d8+3 Slashing"></td>
      <td><input type="text" value="${w.notes || ""}" data-w-idx="${idx}" data-w-k="notes" placeholder="Properties..."></td>
      <td class="no-print row-actions">
        <button type="button" class="icon-btn" data-w-roll="${idx}" title="Tung tấn công & sát thương">🎲</button>
        <button type="button" class="icon-btn" data-w-del="${idx}" title="Xóa">✕</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function renderSpells() {
  const char = getChar();
  const tbody = document.getElementById("spellsBody");
  tbody.innerHTML = "";
  char.spells.forEach((sp, idx) => {
    const tr = document.createElement("tr");
    const hasDesc = Boolean(sp.desc && sp.desc.trim());
    tr.innerHTML = `
      <td><input type="text" value="${sp.level ?? ""}" data-sp-idx="${idx}" data-sp-k="level"></td>
      <td><input type="text" value="${sp.name || ""}" data-sp-idx="${idx}" data-sp-k="name" placeholder="Tên phép..."></td>
      <td><input type="text" value="${sp.time || ""}" data-sp-idx="${idx}" data-sp-k="time"></td>
      <td><input type="text" value="${sp.range || ""}" data-sp-idx="${idx}" data-sp-k="range"></td>
      <td>
        <div class="crm-cell">
          <label class="diamond-check"><input type="checkbox" ${sp.c ? "checked" : ""} data-sp-idx="${idx}" data-sp-chk="c"><span class="diamond"></span><span>C</span></label>
          <label class="diamond-check"><input type="checkbox" ${sp.r ? "checked" : ""} data-sp-idx="${idx}" data-sp-chk="r"><span class="diamond"></span><span>R</span></label>
          <label class="diamond-check"><input type="checkbox" ${sp.m ? "checked" : ""} data-sp-idx="${idx}" data-sp-chk="m"><span class="diamond"></span><span>M</span></label>
        </div>
      </td>
      <td><input type="text" value="${sp.notes || ""}" data-sp-idx="${idx}" data-sp-k="notes"></td>
      <td class="no-print row-actions">
        <button type="button" class="icon-btn ${hasDesc ? "has-desc" : ""}" data-sp-view="${idx}" title="Xem / Sửa mô tả phép">📖</button>
        <button type="button" class="icon-btn" data-sp-del="${idx}" title="Xóa">✕</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function renderAllMarkdown() {
  const char = getChar();
  document.querySelectorAll("[data-md-view]").forEach(el => {
    const key = el.dataset.mdView;
    el.innerHTML = renderMarkdown(char[key] || "", true);
  });
}

function updateDerivedStats() {
  const char = getChar();
  const pb = calcProfBonus(char.level);
  document.getElementById("pbDisplay").textContent = fmtMod(pb);

  const dexMod = calcMod(char.scores.dex);
  document.getElementById("initDisplay").textContent = fmtMod(dexMod);

  for (const ab of ABILITIES) {
    const mod = calcMod(char.scores[ab.key]);
    document.querySelector(`[data-ab-mod="${ab.key}"]`).textContent = fmtMod(mod);

    const saveState = char.saves[ab.key] || 0;
    const saveVal = mod + saveState * pb;
    const saveDot = document.querySelector(`[data-save-dot="${ab.key}"]`);
    saveDot.dataset.state = saveState;
    saveDot.textContent = saveState === 2 ? "★" : "";
    document.querySelector(`[data-save-val="${ab.key}"]`).textContent = fmtMod(saveVal);

    for (const sk of ab.skills) {
      const skState = char.skills[sk.key] || 0;
      const skVal = mod + skState * pb;
      const skDot = document.querySelector(`[data-skill-dot="${sk.key}"]`);
      skDot.dataset.state = skState;
      skDot.textContent = skState === 2 ? "★" : "";
      document.querySelector(`[data-skill-val="${sk.key}"]`).textContent = fmtMod(skVal);
    }
  }

  const percVal = calcMod(char.scores.wis) + (char.skills.perception || 0) * pb;
  document.getElementById("passivePercDisplay").textContent = 10 + percVal;

  const ac = calcArmorClass(char);
  document.getElementById("acDisplayBtn").textContent = ac.total;
  document.getElementById("acFormulaPreview").textContent = `Tổng AC: ${ac.total} = ${ac.formula}`;

  if (char.spellAbility && char.scores[char.spellAbility] !== undefined) {
    const sMod = calcMod(char.scores[char.spellAbility]);
    document.getElementById("spellModDisplay").textContent = fmtMod(sMod);
    document.getElementById("spellDcDisplay").textContent = 8 + pb + sMod;
    document.getElementById("spellAtkDisplay").textContent = fmtMod(pb + sMod);
  } else {
    document.getElementById("spellModDisplay").textContent = "—";
    document.getElementById("spellDcDisplay").textContent = "—";
    document.getElementById("spellAtkDisplay").textContent = "—";
  }

  document.getElementById("totalGpDisplay").textContent = `≈ ${calcTotalGp(char)} GP`;
}

function populateSheet() {
  const char = getChar();
  document.querySelectorAll("[data-field]").forEach(el => {
    const key = el.dataset.field;
    if (el.type === "checkbox") {
      el.checked = Boolean(char[key]);
    } else {
      el.value = char[key] ?? "";
    }
  });

  for (const ab of ABILITIES) {
    document.querySelector(`[data-ab-score="${ab.key}"]`).value = char.scores[ab.key] ?? 10;
  }

  for (let i = 0; i < 9; i++) {
    const slot = char.spellSlots[i] || { total: 0, used: [false, false, false, false] };
    document.querySelector(`[data-slot-total="${i}"]`).value = slot.total;
    for (let j = 0; j < 4; j++) {
      document.querySelector(`[data-slot-used="${i}-${j}"]`).checked = Boolean(slot.used[j]);
    }
  }

  renderCharSelect();
  renderWeapons();
  renderSpells();
  renderAllMarkdown();
  updateDerivedStats();
}

function bindEvents() {
  document.querySelectorAll("[data-field]").forEach(el => {
    const evt = el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input";
    el.addEventListener(evt, () => {
      const char = getChar();
      const key = el.dataset.field;
      char[key] = el.type === "checkbox" ? el.checked : (el.type === "number" ? Number(el.value) : el.value);
      updateDerivedStats();
      if (el.classList.contains("md-edit")) {
        const view = document.querySelector(`[data-md-view="${key}"]`);
        if (view) view.innerHTML = renderMarkdown(char[key], true);
      }
      persist();
    });
  });

  document.getElementById("abilitiesContainer").addEventListener("input", (e) => {
    const scoreEl = e.target.closest("[data-ab-score]");
    if (!scoreEl) return;
    getChar().scores[scoreEl.dataset.abScore] = Number(scoreEl.value) || 10;
    updateDerivedStats();
    persist();
  });

  document.getElementById("abilitiesContainer").addEventListener("click", (e) => {
    const char = getChar();
    const pb = calcProfBonus(char.level);

    const saveDot = e.target.closest("[data-save-dot]");
    if (saveDot) {
      const k = saveDot.dataset.saveDot;
      char.saves[k] = ((char.saves[k] || 0) + 1) % 3;
      updateDerivedStats();
      persist();
      return;
    }

    const skDot = e.target.closest("[data-skill-dot]");
    if (skDot) {
      const k = skDot.dataset.skillDot;
      char.skills[k] = ((char.skills[k] || 0) + 1) % 3;
      updateDerivedStats();
      persist();
      return;
    }

    const modEl = e.target.closest("[data-ab-mod]");
    if (modEl) {
      const k = modEl.dataset.abMod;
      showDiceResult(rollD20(`${k.toUpperCase()} Check`, calcMod(char.scores[k]), getRollMode()));
      return;
    }

    const saveRoll = e.target.closest("[data-save-roll], [data-save-val]");
    if (saveRoll) {
      const k = saveRoll.dataset.saveRoll || saveRoll.dataset.saveVal;
      const val = calcMod(char.scores[k]) + (char.saves[k] || 0) * pb;
      showDiceResult(rollD20(`${k.toUpperCase()} Save`, val, getRollMode()));
      return;
    }

    const skRoll = e.target.closest("[data-skill-roll], [data-skill-val]");
    if (skRoll) {
      const k = skRoll.dataset.skillRoll || skRoll.dataset.skillVal;
      const ab = ABILITIES.find(a => a.skills.some(s => s.key === k));
      const sk = ab.skills.find(s => s.key === k);
      const val = calcMod(char.scores[ab.key]) + (char.skills[k] || 0) * pb;
      showDiceResult(rollD20(sk.label, val, getRollMode()));
    }
  });

  document.getElementById("initBox").addEventListener("click", () => {
    showDiceResult(rollD20("Initiative", calcMod(getChar().scores.dex), getRollMode()));
  });

  document.getElementById("spellAtkBox").addEventListener("click", () => {
    const char = getChar();
    if (!char.spellAbility) return;
    const bonus = calcProfBonus(char.level) + calcMod(char.scores[char.spellAbility]);
    showDiceResult(rollD20("Spell Attack", bonus, getRollMode()));
  });

  document.getElementById("spellSlotsGrid").addEventListener("change", (e) => {
    const char = getChar();
    if (e.target.dataset.slotTotal !== undefined) {
      const i = Number(e.target.dataset.slotTotal);
      char.spellSlots[i].total = Number(e.target.value) || 0;
    }
    if (e.target.dataset.slotUsed !== undefined) {
      const [i, j] = e.target.dataset.slotUsed.split("-").map(Number);
      char.spellSlots[i].used[j] = e.target.checked;
    }
    persist();
  });

  document.getElementById("btnAddWeapon").addEventListener("click", () => {
    getChar().weapons.push({ name: "", atk: "", dmg: "", notes: "" });
    renderWeapons();
    persist();
  });

  document.getElementById("weaponsBody").addEventListener("input", (e) => {
    const idx = e.target.dataset.wIdx;
    const k = e.target.dataset.wK;
    if (idx === undefined) return;
    getChar().weapons[idx][k] = e.target.value;
    persist();
  });

  document.getElementById("weaponsBody").addEventListener("click", (e) => {
    const delBtn = e.target.closest("[data-w-del]");
    if (delBtn) {
      getChar().weapons.splice(Number(delBtn.dataset.wDel), 1);
      renderWeapons();
      persist();
      return;
    }
    const rollBtn = e.target.closest("[data-w-roll]");
    if (rollBtn) {
      const w = getChar().weapons[Number(rollBtn.dataset.wRoll)];
      const atkNum = parseInt(String(w.atk).replace("+", ""), 10);
      if (!Number.isNaN(atkNum)) {
        showDiceResult(rollD20(`${w.name || "Attack"} (Hit)`, atkNum, getRollMode()));
      } else {
        const m = String(w.dmg).match(/\d+d\d+(?:[+-]\d+)?/i);
        if (m) showDiceResult(rollFormula(`${w.name || "Damage"}`, m[0]));
      }
    }
  });

  document.getElementById("btnAddSpell").addEventListener("click", () => {
    getChar().spells.push({ level: "1", name: "", time: "", range: "", c: false, r: false, m: false, notes: "", desc: "" });
    renderSpells();
    persist();
  });

  document.getElementById("spellsBody").addEventListener("input", (e) => {
    const idx = e.target.dataset.spIdx;
    const k = e.target.dataset.spK;
    if (idx === undefined || !k) return;
    getChar().spells[idx][k] = e.target.value;
    persist();
  });

  document.getElementById("spellsBody").addEventListener("change", (e) => {
    const idx = e.target.dataset.spIdx;
    const chk = e.target.dataset.spChk;
    if (idx === undefined || !chk) return;
    getChar().spells[idx][chk] = e.target.checked;
    persist();
  });

  document.getElementById("spellsBody").addEventListener("click", (e) => {
    const delBtn = e.target.closest("[data-sp-del]");
    if (delBtn) {
      getChar().spells.splice(Number(delBtn.dataset.spDel), 1);
      renderSpells();
      persist();
      return;
    }
    const viewBtn = e.target.closest("[data-sp-view]");
    if (viewBtn) {
      activeSpellIdx = Number(viewBtn.dataset.spView);
      const sp = getChar().spells[activeSpellIdx];
      document.getElementById("spellDetailTitle").textContent = sp.name || "Chi tiết phép";
      document.getElementById("spellDetailEdit").value = sp.desc || "";
      document.getElementById("spellDetailView").innerHTML = renderMarkdown(sp.desc || "", false);
      document.getElementById("spellDetailEdit").classList.add("hidden");
      document.getElementById("spellDetailView").classList.remove("hidden");
      document.getElementById("btnToggleSpellEdit").textContent = "✏ Sửa mô tả";
      document.getElementById("spellDetailModal").classList.remove("hidden");
    }
  });

  document.getElementById("btnToggleSpellEdit").addEventListener("click", () => {
    const editEl = document.getElementById("spellDetailEdit");
    const viewEl = document.getElementById("spellDetailView");
    const btn = document.getElementById("btnToggleSpellEdit");
    const isEditing = !editEl.classList.contains("hidden");
    if (isEditing) {
      getChar().spells[activeSpellIdx].desc = editEl.value;
      viewEl.innerHTML = renderMarkdown(editEl.value, false);
      editEl.classList.add("hidden");
      viewEl.classList.remove("hidden");
      btn.textContent = "✏ Sửa mô tả";
      renderSpells();
      persist();
    } else {
      editEl.classList.remove("hidden");
      viewEl.classList.add("hidden");
      btn.textContent = "👁 Lưu & Xem";
    }
  });

  document.addEventListener("click", (e) => {
    const toggleBtn = e.target.closest("[data-toggle-md]");
    if (toggleBtn) {
      const k = toggleBtn.dataset.toggleMd;
      const edit = document.querySelector(`textarea[data-field="${k}"]`);
      const view = document.querySelector(`[data-md-view="${k}"]`);
      const editing = !edit.classList.contains("hidden");
      edit.classList.toggle("hidden", editing);
      view.classList.toggle("hidden", !editing);
      toggleBtn.textContent = editing ? "✏ Sửa" : "👁 Xem";
      if (editing) view.innerHTML = renderMarkdown(edit.value, true);
      return;
    }

    const rollExpr = e.target.closest("[data-roll-expr]");
    if (rollExpr) {
      showDiceResult(rollFormula(`Roll ${rollExpr.dataset.rollExpr}`, rollExpr.dataset.rollExpr));
      return;
    }

    const rollHit = e.target.closest("[data-roll-hit]");
    if (rollHit) {
      showDiceResult(rollD20("Attack Roll", Number(rollHit.dataset.rollHit) || 0, getRollMode()));
      return;
    }

    const rollSkill = e.target.closest("[data-roll-skill]");
    if (rollSkill) {
      const target = rollSkill.dataset.rollSkill;
      const char = getChar();
      const pb = calcProfBonus(char.level);
      for (const ab of ABILITIES) {
        const sk = ab.skills.find(s => s.label.toLowerCase() === target || s.key === target);
        if (sk) {
          const val = calcMod(char.scores[ab.key]) + (char.skills[sk.key] || 0) * pb;
          showDiceResult(rollD20(sk.label, val, getRollMode()));
          return;
        }
      }
    }

    const closeBtn = e.target.closest("[data-close]");
    if (closeBtn) {
      document.getElementById(closeBtn.dataset.close).classList.add("hidden");
    }
  });

  document.getElementById("btnMdMode").addEventListener("click", () => {
    globalMdEdit = !globalMdEdit;
    document.getElementById("btnMdMode").textContent = globalMdEdit ? "✏ MD: Sửa" : "👁 MD: Xem";
    document.querySelectorAll("textarea.md-edit[data-field]").forEach(el => {
      el.classList.toggle("hidden", !globalMdEdit);
    });
    document.querySelectorAll("[data-md-view]").forEach(el => {
      el.classList.toggle("hidden", globalMdEdit);
    });
    if (!globalMdEdit) renderAllMarkdown();
  });

  document.querySelectorAll("[data-page]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-page]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const p = btn.dataset.page;
      document.getElementById("page1").classList.toggle("hidden", p === "2");
      document.getElementById("page2").classList.toggle("hidden", p === "1");
    });
  });

  document.getElementById("btnViewMode").addEventListener("click", (e) => {
    const isMobile = document.body.classList.toggle("mobile-view");
    document.body.classList.toggle("desktop-view", !isMobile);
    e.target.textContent = isMobile ? "Tối ưu ĐT" : "Bản gốc A4";
  });

  const openAcModal = () => {
    const char = getChar();
    document.getElementById("acArmorType").value = char.acArmorType || "unarmored";
    document.getElementById("acCustomBase").value = char.acCustomBase || 10;
    document.getElementById("acMiscBonus").value = char.acMiscBonus || 0;
    document.getElementById("acCustomRow").classList.toggle("hidden", char.acArmorType !== "custom");
    updateDerivedStats();
    document.getElementById("acModal").classList.remove("hidden");
  };

  document.getElementById("acDisplayBtn").addEventListener("click", openAcModal);
  document.getElementById("btnAcConfig").addEventListener("click", openAcModal);

  document.getElementById("acArmorType").addEventListener("change", (e) => {
    document.getElementById("acCustomRow").classList.toggle("hidden", e.target.value !== "custom");
  });

  document.getElementById("btnSaveAc").addEventListener("click", () => {
    const char = getChar();
    char.acArmorType = document.getElementById("acArmorType").value;
    char.acCustomBase = Number(document.getElementById("acCustomBase").value) || 10;
    char.acMiscBonus = Number(document.getElementById("acMiscBonus").value) || 0;
    updateDerivedStats();
    persist();
    document.getElementById("acModal").classList.add("hidden");
    showToast("Đã cập nhật cấu hình AC");
  });

  document.getElementById("btnHpModal").addEventListener("click", () => {
    const c = getChar();
    document.getElementById("hpModalSummary").textContent = `HP: ${c.hpCurrent} / ${c.hpMax} (Temp: ${c.hpTemp})`;
    document.getElementById("hpModal").classList.remove("hidden");
  });

  document.getElementById("btnTakeDamage").addEventListener("click", () => {
    const c = getChar();
    let dmg = Math.max(0, Number(document.getElementById("hpAmountInput").value) || 0);
    if (c.hpTemp > 0) {
      const absorbed = Math.min(c.hpTemp, dmg);
      c.hpTemp -= absorbed;
      dmg -= absorbed;
    }
    c.hpCurrent = Math.max(0, c.hpCurrent - dmg);
    populateSheet();
    persist();
    document.getElementById("hpModal").classList.add("hidden");
    showToast(`HP còn lại: ${c.hpCurrent}/${c.hpMax}`);
  });

  document.getElementById("btnHealHp").addEventListener("click", () => {
    const c = getChar();
    const heal = Math.max(0, Number(document.getElementById("hpAmountInput").value) || 0);
    c.hpCurrent = Math.min(c.hpMax, c.hpCurrent + heal);
    populateSheet();
    persist();
    document.getElementById("hpModal").classList.add("hidden");
    showToast(`Đã hồi máu: ${c.hpCurrent}/${c.hpMax}`);
  });

  document.getElementById("btnSetTempHp").addEventListener("click", () => {
    const c = getChar();
    c.hpTemp = Math.max(0, Number(document.getElementById("hpAmountInput").value) || 0);
    populateSheet();
    persist();
    document.getElementById("hpModal").classList.add("hidden");
    showToast(`Temp HP: ${c.hpTemp}`);
  });

  document.getElementById("btnShortRest").addEventListener("click", () => {
    const c = getChar();
    const m = String(c.hdMax || "1d8").match(/d(\d+)/i);
    const die = m ? `1d${m[1]}` : "1d8";
    const con = calcMod(c.scores.con);
    const res = rollFormula("Short Rest Hit Die", `${die}${con >= 0 ? "+" + con : con}`);
    if (res) {
      const heal = Math.max(1, res.total);
      c.hpCurrent = Math.min(c.hpMax, c.hpCurrent + heal);
      populateSheet();
      persist();
      showDiceResult(res);
    }
  });

  document.getElementById("btnLongRest").addEventListener("click", () => {
    const c = getChar();
    c.hpCurrent = c.hpMax;
    c.hpTemp = 0;
    c.spellSlots.forEach(s => { s.used = [false, false, false, false]; });
    populateSheet();
    persist();
    showToast("Long Rest: Đã hồi đầy HP & Spell Slots");
  });

  document.getElementById("btnDiceModal").addEventListener("click", () => {
    document.getElementById("diceModal").classList.remove("hidden");
  });

  document.querySelectorAll("[data-qdice]").forEach(btn => {
    btn.addEventListener("click", () => {
      const expr = btn.dataset.qdice;
      if (expr === "1d20") showDiceResult(rollD20("d20", 0, getRollMode()));
      else showDiceResult(rollFormula(expr, expr));
    });
  });

  document.getElementById("btnRollCustom").addEventListener("click", () => {
    const expr = document.getElementById("customDiceInput").value.trim();
    if (!expr) return;
    const res = rollFormula(expr, expr);
    if (res) showDiceResult(res);
    else showToast("Công thức xúc xắc không hợp lệ");
  });

  document.getElementById("charSelect").addEventListener("change", (e) => {
    activeId = e.target.value;
    populateSheet();
    persist();
  });

  document.getElementById("btnNewChar").addEventListener("click", () => {
    const c = createDefaultCharacter("Nhân vật mới");
    characters.push(c);
    activeId = c.id;
    populateSheet();
    persist();
    showToast("Đã tạo nhân vật mới");
  });

  document.getElementById("btnCloneChar").addEventListener("click", () => {
    const copy = JSON.parse(JSON.stringify(getChar()));
    copy.id = "char_" + Date.now();
    copy.name = (copy.name || "Nhân vật") + " (Bản sao)";
    characters.push(copy);
    activeId = copy.id;
    populateSheet();
    persist();
    showToast("Đã nhân bản nhân vật");
  });

  document.getElementById("btnDeleteChar").addEventListener("click", () => {
    if (characters.length <= 1) {
      showToast("Phải giữ lại ít nhất 1 nhân vật");
      return;
    }
    if (!confirm("Xóa nhân vật đang chọn?")) return;
    characters = characters.filter(c => c.id !== activeId);
    activeId = characters[0].id;
    populateSheet();
    persist();
    showToast("Đã xóa nhân vật");
  });

  const menu = document.getElementById("menuDropdown");
  document.getElementById("btnMenu").addEventListener("click", () => menu.classList.toggle("hidden"));
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".dropdown")) menu.classList.add("hidden");
  });

  document.getElementById("btnExportOne").addEventListener("click", () => {
    const c = getChar();
    downloadJson(c, `${(c.name || "character").replace(/\s+/g, "_")}.json`);
    menu.classList.add("hidden");
  });

  document.getElementById("btnExportAll").addEventListener("click", () => {
    downloadJson(characters, "dnd_all_characters.json");
    menu.classList.add("hidden");
  });

  document.getElementById("btnImportJson").addEventListener("click", () => {
    document.getElementById("importFileInput").click();
    menu.classList.add("hidden");
  });

  document.getElementById("importFileInput").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (Array.isArray(data)) {
        data.forEach(item => {
          item.id = "char_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
          characters.push(Object.assign(createDefaultCharacter(), item));
        });
        activeId = characters[characters.length - 1].id;
      } else {
        data.id = "char_" + Date.now();
        characters.push(Object.assign(createDefaultCharacter(), data));
        activeId = data.id;
      }
      populateSheet();
      persist();
      showToast("Đã nhập dữ liệu JSON thành công");
    } catch (err) {
      showToast("File JSON không hợp lệ");
    }
    e.target.value = "";
  });

  document.getElementById("btnPrint").addEventListener("click", () => {
    menu.classList.add("hidden");
    window.print();
  });

  document.getElementById("btnResetChar").addEventListener("click", () => {
    menu.classList.add("hidden");
    if (!confirm("Xóa trắng toàn bộ thông tin nhân vật hiện tại?")) return;
    const idx = characters.findIndex(c => c.id === activeId);
    const fresh = createDefaultCharacter();
    fresh.id = activeId;
    characters[idx] = fresh;
    populateSheet();
    persist();
    showToast("Đã làm mới nhân vật");
  });

  const openLibrary = (tab = "spells") => {
    document.getElementById("libraryModal").classList.remove("hidden");
    const tabBtn = document.querySelector(`[data-lib-tab="${tab}"]`);
    if (tabBtn) tabBtn.click();
    else loadTabData(tab);
  };

  document.getElementById("btnLibrary").addEventListener("click", () => openLibrary("spells"));
  document.getElementById("btnOpenSpellLib").addEventListener("click", () => openLibrary("spells"));

  initLibrary((tab, item, md, meta) => {
    const c = getChar();
    if (tab === "spells") {
      c.spells.push({
        level: String(item.level ?? 0),
        name: item.name || "",
        time: meta.time || "",
        range: meta.range || "",
        c: meta.conc,
        r: meta.ritual,
        m: meta.mat,
        notes: item.source || "",
        desc: md
      });
      renderSpells();
      persist();
      showToast(`Đã thêm phép: ${item.name}`);
    } else if (tab === "items") {
      if (item.dmg1) {
        c.weapons.push({
          name: item.name || "",
          atk: "",
          dmg: `${item.dmg1} ${item.dmgType || ""}`.trim(),
          notes: item.source || ""
        });
        renderWeapons();
      } else {
        c.equipment = (c.equipment ? c.equipment + "\n\n" : "") + md;
        renderAllMarkdown();
      }
      persist();
      showToast(`Đã thêm vật phẩm: ${item.name}`);
    } else if (tab === "feats") {
      c.feats = (c.feats ? c.feats + "\n\n" : "") + md;
      populateSheet();
      persist();
      showToast(`Đã thêm Feat: ${item.name}`);
    } else if (tab === "races") {
      c.species = item.name || c.species;
      c.speciesTraits = (c.speciesTraits ? c.speciesTraits + "\n\n" : "") + md;
      populateSheet();
      persist();
      showToast(`Đã thêm Species: ${item.name}`);
    } else if (tab === "backgrounds") {
      c.background = item.name || c.background;
      c.backstory = (c.backstory ? c.backstory + "\n\n" : "") + md;
      populateSheet();
      persist();
      showToast(`Đã thêm Background: ${item.name}`);
    }
  });
}

buildAbilitiesUI();
buildSpellSlotsUI();
bindEvents();
populateSheet();

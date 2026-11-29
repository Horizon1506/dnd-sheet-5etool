const STORAGE_KEY = "dnd_wow_sheet_v2_characters";
const ACTIVE_KEY = "dnd_wow_sheet_v2_active";

export function createDefaultCharacter(name = "") {
  return {
    id: "char_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
    name,
    background: "",
    charClass: "",
    species: "",
    subclass: "",
    level: 1,
    xp: "0",
    hasShield: false,
    acArmorType: "unarmored",
    acCustomBase: 10,
    acMiscBonus: 0,
    hpCurrent: 10,
    hpTemp: 0,
    hpMax: 10,
    hdSpent: "0",
    hdMax: "1d8",
    dsSucc1: false, dsSucc2: false, dsSucc3: false,
    dsFail1: false, dsFail2: false, dsFail3: false,
    speed: "30 ft.",
    size: "Medium",
    heroicInspiration: false,
    scores: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    saves: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
    skills: {
      athletics: 0, acrobatics: 0, sleight: 0, stealth: 0,
      arcana: 0, history: 0, investigation: 0, nature: 0, religion: 0,
      animal: 0, insight: 0, medicine: 0, perception: 0, survival: 0,
      deception: 0, intimidation: 0, performance: 0, persuasion: 0
    },
    armorLight: false, armorMedium: false, armorHeavy: false, armorShields: false,
    profWeapons: "",
    profTools: "",
    weapons: [
      { name: "", atk: "", dmg: "", notes: "" },
      { name: "", atk: "", dmg: "", notes: "" },
      { name: "", atk: "", dmg: "", notes: "" }
    ],
    classFeatures1: "",
    classFeatures2: "",
    speciesTraits: "",
    feats: "",
    spellAbility: "",
    spellSlots: Array.from({ length: 9 }, () => ({ total: 0, used: [false, false, false, false] })),
    spells: [
      { level: "0", name: "", time: "", range: "", c: false, r: false, m: false, notes: "", desc: "" },
      { level: "1", name: "", time: "", range: "", c: false, r: false, m: false, notes: "", desc: "" }
    ],
    appearance: "",
    backstory: "",
    alignment: "",
    languages: "",
    equipment: "",
    attuneCheck1: false, attuneItem1: "",
    attuneCheck2: false, attuneItem2: "",
    attuneCheck3: false, attuneItem3: "",
    cp: 0, sp: 0, ep: 0, gp: 0, pp: 0
  };
}

export function loadAllCharacters() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return [createDefaultCharacter()];
}

export function saveAllCharacters(chars, activeId) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(chars));
  if (activeId) localStorage.setItem(ACTIVE_KEY, activeId);
}

export function getActiveCharId(chars) {
  const saved = localStorage.getItem(ACTIVE_KEY);
  if (saved && chars.some(c => c.id === saved)) return saved;
  return chars[0].id;
}

export function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ABILITIES = [
  { key: "str", label: "STRENGTH", skills: [{ key: "athletics", label: "Athletics" }] },
  {
    key: "int", label: "INTELLIGENCE",
    skills: [
      { key: "arcana", label: "Arcana" },
      { key: "history", label: "History" },
      { key: "investigation", label: "Investigation" },
      { key: "nature", label: "Nature" },
      { key: "religion", label: "Religion" }
    ]
  },
  {
    key: "dex", label: "DEXTERITY",
    skills: [
      { key: "acrobatics", label: "Acrobatics" },
      { key: "sleight", label: "Sleight of Hand" },
      { key: "stealth", label: "Stealth" }
    ]
  },
  {
    key: "wis", label: "WISDOM",
    skills: [
      { key: "animal", label: "Animal Handling" },
      { key: "insight", label: "Insight" },
      { key: "medicine", label: "Medicine" },
      { key: "perception", label: "Perception" },
      { key: "survival", label: "Survival" }
    ]
  },
  { key: "con", label: "CONSTITUTION", skills: [] },
  {
    key: "cha", label: "CHARISMA",
    skills: [
      { key: "deception", label: "Deception" },
      { key: "intimidation", label: "Intimidation" },
      { key: "performance", label: "Performance" },
      { key: "persuasion", label: "Persuasion" }
    ]
  }
];

export function calcMod(score) {
  const n = Number(score);
  if (Number.isNaN(n)) return 0;
  return Math.floor((n - 10) / 2);
}

export function fmtMod(val) {
  return val >= 0 ? `+${val}` : `${val}`;
}

export function calcProfBonus(level) {
  const lv = Math.max(1, Math.min(20, Number(level) || 1));
  return Math.ceil(lv / 4) + 1;
}

export function calcArmorClass(char) {
  const dex = calcMod(char.scores.dex);
  const con = calcMod(char.scores.con);
  const wis = calcMod(char.scores.wis);
  const shield = char.hasShield ? 2 : 0;
  const misc = Number(char.acMiscBonus) || 0;
  let base = 10;
  let formula = "";

  switch (char.acArmorType) {
    case "mage_armor":
      base = 13 + dex;
      formula = `13 + DEX (${fmtMod(dex)})`;
      break;
    case "barbarian":
      base = 10 + dex + con;
      formula = `10 + DEX (${fmtMod(dex)}) + CON (${fmtMod(con)})`;
      break;
    case "monk":
      base = 10 + dex + wis;
      formula = `10 + DEX (${fmtMod(dex)}) + WIS (${fmtMod(wis)})`;
      break;
    case "padded":
      base = 11 + dex;
      formula = `11 + DEX (${fmtMod(dex)})`;
      break;
    case "studded":
      base = 12 + dex;
      formula = `12 + DEX (${fmtMod(dex)})`;
      break;
    case "hide":
      base = 12 + Math.min(2, dex);
      formula = `12 + DEX max 2 (${fmtMod(Math.min(2, dex))})`;
      break;
    case "chain_shirt":
      base = 13 + Math.min(2, dex);
      formula = `13 + DEX max 2 (${fmtMod(Math.min(2, dex))})`;
      break;
    case "scale_mail":
      base = 14 + Math.min(2, dex);
      formula = `14 + DEX max 2 (${fmtMod(Math.min(2, dex))})`;
      break;
    case "half_plate":
      base = 15 + Math.min(2, dex);
      formula = `15 + DEX max 2 (${fmtMod(Math.min(2, dex))})`;
      break;
    case "ring_mail":
      base = 14;
      formula = "14 (Heavy)";
      break;
    case "chain_mail":
      base = 16;
      formula = "16 (Heavy)";
      break;
    case "splint":
      base = 17;
      formula = "17 (Heavy)";
      break;
    case "plate":
      base = 18;
      formula = "18 (Heavy)";
      break;
    case "custom":
      base = Number(char.acCustomBase) || 10;
      formula = `Tùy chỉnh (${base})`;
      break;
    default:
      base = 10 + dex;
      formula = `10 + DEX (${fmtMod(dex)})`;
  }

  if (shield) formula += " + Shield (+2)";
  if (misc) formula += ` + Khác (${fmtMod(misc)})`;
  return { total: base + shield + misc, formula };
}

export function calcTotalGp(char) {
  const cp = Number(char.cp) || 0;
  const sp = Number(char.sp) || 0;
  const ep = Number(char.ep) || 0;
  const gp = Number(char.gp) || 0;
  const pp = Number(char.pp) || 0;
  const total = cp * 0.01 + sp * 0.1 + ep * 0.5 + gp + pp * 10;
  return Number(total.toFixed(2));
}

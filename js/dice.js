const historyList = [];

function rollSingleDie(sides) {
  return Math.floor(Math.random() * sides) + 1;
}

export function evaluateFormula(formula) {
  const clean = String(formula).replace(/\s+/g, "").toLowerCase();
  const tokens = clean.match(/[+-]?[^+-]+/g);
  if (!tokens) return null;

  let total = 0;
  const parts = [];

  for (const raw of tokens) {
    const sign = raw.startsWith("-") ? -1 : 1;
    const body = raw.replace(/^[+-]/, "");
    const m = body.match(/^(\d*)d(\d+)(kh\d+|kl\d+)?$/);
    if (m) {
      const count = Math.min(100, Math.max(1, parseInt(m[1] || "1", 10)));
      const sides = Math.min(1000, Math.max(2, parseInt(m[2], 10)));
      const keep = m[3];
      const rolls = Array.from({ length: count }, () => rollSingleDie(sides));
      let used = [...rolls];
      if (keep) {
        const kCount = parseInt(keep.slice(2), 10);
        const sorted = [...rolls].sort((a, b) => keep.startsWith("kh") ? b - a : a - b);
        used = sorted.slice(0, kCount);
      }
      const sum = used.reduce((a, b) => a + b, 0) * sign;
      total += sum;
      parts.push(`${sign < 0 ? "-" : ""}${count}d${sides}[${rolls.join(",")}]`);
    } else if (/^\d+$/.test(body)) {
      const val = parseInt(body, 10) * sign;
      total += val;
      parts.push(`${val >= 0 ? "+" : ""}${val}`);
    } else {
      return null;
    }
  }

  return { total, detail: parts.join(" ") };
}

export function rollD20(label, bonus = 0, mode = "normal") {
  const r1 = rollSingleDie(20);
  const r2 = mode === "normal" ? null : rollSingleDie(20);
  let chosen = r1;
  if (mode === "adv") chosen = Math.max(r1, r2);
  if (mode === "dis") chosen = Math.min(r1, r2);
  const total = chosen + bonus;
  const bStr = bonus === 0 ? "" : bonus > 0 ? `+${bonus}` : `${bonus}`;
  const detail = r2 !== null ? `d20[${r1}, ${r2}] → ${chosen}${bStr}` : `d20[${r1}]${bStr}`;
  const nat = chosen === 20 ? "nat20" : chosen === 1 ? "nat1" : "";
  addHistory(label, total, detail);
  return { label, total, detail, nat };
}

export function rollFormula(label, formula) {
  const res = evaluateFormula(formula);
  if (!res) return null;
  addHistory(label, res.total, res.detail);
  return { label, total: res.total, detail: res.detail, nat: "" };
}

function addHistory(label, total, detail) {
  historyList.unshift(`${label}: ${total} (${detail})`);
  if (historyList.length > 15) historyList.pop();
}

export function getDiceHistory() {
  return historyList;
}

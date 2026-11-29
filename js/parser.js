function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function parse5eTags(text) {
  let out = text.replace(/\{@([a-zA-Z0-9]+)\s+([^}]+)\}/g, (_, tag, content) => {
    const parts = content.split("|");
    const main = parts[0].trim();
    const display = (parts[2] || main).trim();
    const t = tag.toLowerCase();

    if (t === "damage" || t === "dice" || t === "scaledamage" || t === "scaledice") {
      const expr = parts[2] ? parts[2].trim() : main;
      return `<button type="button" class="dice-chip" data-roll-expr="${expr}">🎲 ${expr}</button>`;
    }
    if (t === "hit" || t === "d20") {
      const num = parseInt(main.replace("+", ""), 10) || 0;
      const lbl = num >= 0 ? `+${num}` : `${num}`;
      return `<button type="button" class="dice-chip" data-roll-hit="${num}">⚔ ${lbl}</button>`;
    }
    if (t === "skill") {
      return `<button type="button" class="dice-chip" data-roll-skill="${main.toLowerCase()}">🎯 ${display}</button>`;
    }
    if (t === "dc") {
      return `<span class="tag-dc">DC ${main}</span>`;
    }
    if (t === "spell") {
      return `<span class="tag-spell">${display}</span>`;
    }
    if (t === "condition" || t === "status") {
      return `<span class="tag-cond">${display}</span>`;
    }
    if (t === "atk") {
      const map = { mw: "Melee Weapon Attack:", rw: "Ranged Weapon Attack:", ms: "Melee Spell Attack:", rs: "Ranged Spell Attack:" };
      return `<em>${map[main] || main}</em>`;
    }
    if (t === "recharge") {
      return `<span class="tag-misc">(Recharge ${main}-6)</span>`;
    }
    return `<span class="tag-misc">${display}</span>`;
  });

  out = out.replace(/\{@h\}/g, "<em>Hit: </em>");

  out = out.replace(/(^|[\s(])(\d+d\d+(?:[+-]\d+)?)(?=[\s.,;!?)]|$)/g, (m, pre, expr) => {
    return `${pre}<button type="button" class="dice-chip" data-roll-expr="${expr}">🎲 ${expr}</button>`;
  });

  return out;
}

function renderInline(line) {
  let s = escapeHtml(line);
  s = parse5eTags(s);
  s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*(.+?)\*/g, "<em>$1</em>");
  s = s.replace(/~~(.+?)~~/g, "<del>$1</del>");
  s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
  return s;
}

function renderBodyLines(lines) {
  let html = "";
  let inUl = false;
  let inTable = false;

  const closeLists = () => {
    if (inUl) { html += "</ul>"; inUl = false; }
    if (inTable) { html += "</tbody></table>"; inTable = false; }
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) {
      closeLists();
      continue;
    }
    if (raw.startsWith("|") && raw.endsWith("|")) {
      const cells = raw.slice(1, -1).split("|").map(c => c.trim());
      if (cells.every(c => /^[-:]+$/.test(c))) continue;
      if (!inTable) {
        closeLists();
        inTable = true;
        html += "<table><thead><tr>" + cells.map(c => `<th>${renderInline(c)}</th>`).join("") + "</tr></thead><tbody>";
      } else {
        html += "<tr>" + cells.map(c => `<td>${renderInline(c)}</td>`).join("") + "</tr>";
      }
      continue;
    }
    if (/^[-*]\s+/.test(raw)) {
      if (inTable) { html += "</tbody></table>"; inTable = false; }
      if (!inUl) { html += "<ul>"; inUl = true; }
      html += `<li>${renderInline(raw.replace(/^[-*]\s+/, ""))}</li>`;
      continue;
    }
    closeLists();
    if (/^>\s?/.test(raw)) {
      html += `<blockquote>${renderInline(raw.replace(/^>\s?/, ""))}</blockquote>`;
    } else if (/^---+$/.test(raw)) {
      html += "<hr>";
    } else {
      html += `<p>${renderInline(raw)}</p>`;
    }
  }
  closeLists();
  return html;
}

export function renderMarkdown(text, collapsible = true) {
  if (!text || !text.trim()) {
    return `<div class="md-placeholder">Chạm ✏ Sửa để nhập văn bản (hỗ trợ Markdown &amp; 5etools)...</div>`;
  }

  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (!collapsible) return renderBodyLines(lines);

  const sections = [];
  let current = { title: null, lines: [] };

  for (const line of lines) {
    const hMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (hMatch) {
      if (current.title !== null || current.lines.length > 0) sections.push(current);
      current = { title: hMatch[1].trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.title !== null || current.lines.length > 0) sections.push(current);

  return sections.map(sec => {
    const body = renderBodyLines(sec.lines);
    if (!sec.title) return body;
    return `<details><summary>${renderInline(sec.title)}</summary>${body}</details>`;
  }).join("");
}

export function entriesToMarkdown(entries, depth = 0) {
  if (!entries) return "";
  if (typeof entries === "string") return entries;
  if (Array.isArray(entries)) {
    return entries.map(e => entriesToMarkdown(e, depth)).filter(Boolean).join("\n\n");
  }
  if (typeof entries === "object") {
    if (entries.type === "list") {
      return (entries.items || []).map(item => {
        if (typeof item === "string") return `- ${item}`;
        if (item.name && item.entry) return `- **${item.name}:** ${item.entry}`;
        if (item.name && item.entries) return `- **${item.name}:** ${entriesToMarkdown(item.entries, depth + 1)}`;
        return `- ${entriesToMarkdown(item, depth + 1)}`;
      }).join("\n");
    }
    if (entries.type === "table") {
      const cols = entries.colLabels || [];
      const header = cols.length ? `| ${cols.join(" | ")} |\n| ${cols.map(() => "---").join(" | ")} |` : "";
      const rows = (entries.rows || []).map(r => {
        const arr = Array.isArray(r) ? r : (r.row || []);
        return `| ${arr.map(c => typeof c === "object" ? (c.entry || JSON.stringify(c)) : c).join(" | ")} |`;
      }).join("\n");
      const cap = entries.caption ? `**${entries.caption}**\n` : "";
      return `${cap}${header}\n${rows}`;
    }
    if (entries.entries) {
      const head = entries.name ? `**${entries.name}.** ` : "";
      return `${head}${entriesToMarkdown(entries.entries, depth + 1)}`;
    }
    if (entries.entry) {
      const head = entries.name ? `**${entries.name}.** ` : "";
      return `${head}${entries.entry}`;
    }
  }
  return "";
}

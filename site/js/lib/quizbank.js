// Shared interactive practice-question bank for the midterm and final study guides.
// Pools questions from the guide's own <template> and from the given chapter pages, with topic filters,
// optional scope presets, question-count selector, shuffle, and first-try score tracking.
import { enhanceQuizzes, PAGES } from "../layout.js";
import { h, $$, button } from "./ui.js";
import { t as tl } from "./i18n.js";

function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Mount an interactive quiz bank inside `host`.
 * @param {HTMLElement|null} host
 * @param {{ ownTemplate?: HTMLTemplateElement|null, chapters: Array<{id:string,ch:string,title:string}>, guideLabel: string, presets?: Array<{label:string, match:(id:string)=>boolean}> }} opts
 */
export function mountQuizBank(host, { ownTemplate, chapters, guideLabel, presets = [] }) {
  if (!host) return;
  const own = ownTemplate
    ? $$(".quiz", ownTemplate.content).map((q) => ({ topic: q.dataset.topic || "Rehber", html: q.outerHTML }))
    : [];
  const list = h("div");
  const score = h("span", { class: "bank-score", "aria-live": "polite" });
  const on = new Set(["Rehber", ...chapters.map((p) => p.id)]);
  const checks = new Map();
  const presetBtns = [];
  let pool = null, size = 10, answered = 0, correct = 0;

  const paintScore = () => {
    score.textContent = answered
      ? tl(`İlk denemede ${answered} sorudan ${correct} doğru`, `${correct} of ${answered} right on the first try`)
      : tl("Puan, bir soruyu cevaplayınca başlar.", "The score starts when you answer a question.");
  };

  const syncPresetStates = () => {
    for (const { btn, match } of presetBtns) {
      const exact = [...checks.keys()].every((id) => on.has(id) === Boolean(match(id)));
      btn.setAttribute("aria-pressed", String(exact));
    }
  };

  async function loadPool() {
    if (pool) return pool;
    const parser = new DOMParser();
    const pages = await Promise.all(chapters.map(async (p) => {
      try {
        const res = await fetch(`${p.id}.html`);
        if (!res.ok) return [];
        const doc = parser.parseFromString(await res.text(), "text/html");
        return $$(".quiz", doc).map((q) => ({ topic: p.id, html: q.outerHTML }));
      } catch {
        return [];
      }
    }));
    pool = [...own, ...pages.flat()];
    return pool;
  }

  async function deal() {
    const all = await loadPool();
    const pick = shuffle(all.filter((q) => on.has(q.topic))).slice(0, size || undefined);
    answered = 0;
    correct = 0;
    paintScore();
    list.replaceChildren(...pick.map((q) => {
      const box = h("div", { html: q.html });
      const info = PAGES.find((p) => p.id === q.topic);
      box.append(h("div", { class: "quiz-src" },
        info ? h("a", { href: `${info.id}.html` }, `${info.title} · ${info.ch}`) : guideLabel));
      return box;
    }));
    if (!pick.length) {
      list.append(h("p", { class: "muted" },
        tl("Soru seçilmedi: yukarıdan en az bir konu işaretleyin.", "No questions selected: tick at least one topic above.")));
    }
    enhanceQuizzes(list);
  }

  list.addEventListener("quizanswer", (e) => {
    if (!e.detail.firstTry) return;
    answered++;
    if (e.detail.correct) correct++;
    paintScore();
  });

  const applyPreset = (match) => {
    on.clear();
    for (const [id, input] of checks) {
      const active = Boolean(match(id));
      input.checked = active;
      if (active) on.add(id);
    }
    syncPresetStates();
    deal();
  };

  const presetBar = presets.length
    ? h("div", { class: "btn-row bank-presets", role: "group", "aria-label": tl("Hızlı konu seçimi", "Quick topic presets") },
        ...presets.map(({ label, match }) => {
          const btn = button(label, () => applyPreset(match), { small: true });
          presetBtns.push({ btn, match });
          return btn;
        }))
    : null;

  const topicBox = h("div", { class: "bank-topics" });
  const entries = [
    ["Rehber", tl("Rehberin soruları", "The guide's questions")],
    ...chapters.map((p) => [p.id, `${p.ch} · ${p.title}`]),
  ];
  for (const [id, label] of entries) {
    const input = h("input", { type: "checkbox" });
    input.checked = true;
    input.addEventListener("change", () => {
      if (input.checked) on.add(id);
      else on.delete(id);
      syncPresetStates();
      deal();
    });
    checks.set(id, input);
    topicBox.append(h("label", {}, input, label));
  }

  const sizeSel = h("select", { "aria-label": tl("Soru sayısı", "Number of questions") },
    ...[["10", 10], ["20", 20], [tl("Hepsi", "All"), 0]].map(([l, v]) => h("option", { value: v }, l)));
  sizeSel.addEventListener("change", () => { size = Number(sizeSel.value); deal(); });

  host.append(
    h("div", { class: "bank-bar" },
      h("label", { class: "small" }, tl("Soru sayısı: ", "Number of questions: "), sizeSel),
      button(tl("Yeni set", "New set"), deal, { kind: "primary" }),
      score),
    presetBar,
    topicBox,
    list);
  host.classList.add("bank");
  syncPresetStates();
  deal();
}

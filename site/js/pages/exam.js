// Midterm study guide: exam-style SQL problems checked against a model solution, a worked ER design problem,
// and a practice set dealt from the guide's own question bank plus the quizzes of every Ch 1-7 page.
import { enhanceCallouts, PAGES } from "../layout.js";
import { h, $, button } from "../lib/ui.js";
import { TABLES } from "../lib/company.js";
import { createSqlBox } from "../lib/sqlbox.js";
import { SQL_PROBLEMS } from "../lib/exam-problems.js";
import { mountExercise } from "../lib/er-inline.js";
import { mountQuizBank } from "../lib/quizbank.js";
import { t as tl, tx } from "../lib/i18n.js";

// ---- the ER design problem: draw it on the page, check it, open the solution
mountExercise($("#er-draw"), "university", { showText: false });

// ---- SQL problems
const host = $("#sql-list");
for (const p of SQL_PROBLEMS) {
  const sec = h("section", { class: "exercise", id: p.id });
  sec.append(h("h3", { "data-toc": `Problem ${p.id.slice(1)} · ${tx(p, "title")}` }, `Problem ${p.id.slice(1)}`, h("span", { class: "stars" }, "★".repeat(p.level) + "☆".repeat(3 - p.level)), h("span", {}, tx(p, "title"))),
    h("p", { html: tx(p, "text") }),
    h("div", { class: "hint callout note", "data-label": tl("İpucu", "Hint"), html: `<p>${tx(p, "hint")}</p>` }));
  sec.append(createSqlBox({
    title: `Problem ${p.id.slice(1)} <span class="muted">· ${tl("cevabınız", "your answer")}</span>`,
    code: "-- your query\n", saveKey: `sql:exam:${p.id}`, rows: 4, tables: TABLES,
    reference: { sql: p.solution, label: `Problem ${p.id.slice(1)}` },
  }));
  const sol = h("div", { hidden: true },
    createSqlBox({ title: tl("Örnek çözüm", "Model solution"), code: p.solution, resetButton: false, foot: false }),
    h("div", { class: "callout key", "data-label": tl("Açıklama", "Explanation"), html: `<p>${tx(p, "explain")}</p>` }));
  const b = button(tl("Çözümü göster", "Show the solution"), () => { sol.hidden = !sol.hidden; b.textContent = sol.hidden ? tl("Çözümü göster", "Show the solution") : tl("Çözümü gizle", "Hide the solution"); });
  sec.append(h("div", { class: "btn-row" }, b), sol);
  host.append(sec);
}
enhanceCallouts(host);

// ---- practice set (Ch 1–7)
mountQuizBank($("#bank"), {
  ownTemplate: $("#exam-questions"),
  chapters: PAGES.filter((p) => p.ch && parseInt(p.ch.slice(3), 10) <= 7),
  guideLabel: tl("Arasınav rehberi", "Midterm guide"),
});

// Final exam study guide: interactive mixed practice bank dealt from the guide's own questions plus the quizzes of
// every chapter included in the final (excluding optional / not-in-final chapters such as Ch 11 PHP).
import { PAGES } from "../layout.js";
import { $ } from "../lib/ui.js";
import { mountQuizBank } from "../lib/quizbank.js";
import { t as tl } from "../lib/i18n.js";

const chapters = PAGES.filter((p) => p.ch && !p.notInFinal);
const chNum = (id) => {
  const p = chapters.find((x) => x.id === id);
  return p ? parseInt(p.ch.replace(/^Ch\s+/i, ""), 10) || 0 : 0;
};

mountQuizBank($("#final-bank"), {
  ownTemplate: $("#final-questions"),
  chapters,
  guideLabel: tl("Final rehberi", "Final guide"),
  presets: [
    { label: tl("Final önceliği (Ch 1–2 hariç)", "Final priority (skip Ch 1–2)"), match: (id) => id === "Rehber" || chNum(id) >= 3 },
    { label: tl("Tüm final (Ch 1–20)", "All final (Ch 1–20)"), match: () => true },
    { label: tl("Yalnızca arasınav sonrası (Ch 8–20)", "Post-midterm only (Ch 8–20)"), match: (id) => id === "Rehber" || chNum(id) >= 8 },
    { label: tl("Yalnızca arasınav (Ch 1–7)", "Midterm only (Ch 1–7)"), match: (id) => chNum(id) >= 1 && chNum(id) <= 7 },
  ],
});

// The course from zero: one linear course page. Each module (an h2 with id m0…m8) ends with an "I understand" box; the
// choices are kept in this browser and a bar at the top shows how many modules are done.
import "../layout.js";
import { $, $$, h } from "../lib/ui.js";
import { t as tl } from "../lib/i18n.js";

const KEY = "zero-to-final:done";
const load = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { return new Set(); } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch { /* private mode: progress is not kept */ } };

const done = load();
const modules = $$(".content > h2").filter((x) => /^m\d$/.test(x.id));
const host = $("#z-progress");
const bar = h("div", { class: "z-bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(modules.length) }, h("span"));
const label = h("p", { class: "z-label small", "aria-live": "polite" });
const list = h("ol", { class: "z-steps" });

function paint() {
  const n = modules.filter((m) => done.has(m.id)).length;
  bar.setAttribute("aria-valuenow", String(n));
  bar.firstChild.style.width = `${(100 * n) / modules.length}%`;
  label.textContent = n === modules.length
    ? tl("Bütün modülleri bitirdiniz. Sınava hazırlanıyorsanız arasınav ve final rehberlerindeki deneme bankalarıyla pratik yapın.", "You have finished every module. If you are preparing for an exam, practise with the banks in the midterm and final guides.")
    : tl(`${modules.length} modülden ${n} tanesini anladım olarak işaretlediniz.`, `You have marked ${n} of ${modules.length} modules as understood.`);
  for (const li of list.children) li.classList.toggle("done", done.has(li.dataset.id));
}

for (const m of modules) {
  const name = m.textContent.split("·")[0].trim();
  list.append(h("li", { dataset: { id: m.id } }, h("a", { href: `#${m.id}` }, name)));
  // the box goes right before the next module (or at the end of the page)
  let end = m.nextElementSibling;
  while (end && !(end.tagName === "H2")) end = end.nextElementSibling;
  const box = h("input", { type: "checkbox", checked: done.has(m.id) });
  box.addEventListener("change", () => { box.checked ? done.add(m.id) : done.delete(m.id); save(done); paint(); });
  const row = h("label", { class: "z-check" }, box, tl(` ${name}: anladım`, ` ${name}: I understand`));
  const pager = m.parentElement.querySelector(".pager");
  if (end) end.before(row); else if (pager) pager.before(row); else m.parentElement.append(row);
}

if (host) host.replaceChildren(h("div", { class: "z-progress" }, h("div", { class: "z-head" }, h("strong", {}, tl("İlerlemeniz", "Your progress")), label), bar, list));
paint();

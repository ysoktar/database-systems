// Site structure: every page in the navigation exists, every local link and script resolves,
// every page names itself correctly, and the SQL helpers behave like the notebook's Python.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { splitSQL, quantize2, pyDumps, commandTag, caption } from "../site/js/lib/sqlcore.js";

const site = join(import.meta.dirname, "..", "site");
const layout = readFileSync(join(site, "js", "layout.js"), "utf8");
const navIds = [...layout.slice(layout.indexOf("export const NAV"), layout.indexOf("const ALL")).matchAll(/\{ id: "([^"]+)"/g)].map((m) => m[1]);
const pages = readdirSync(site).filter((f) => f.endsWith(".html"));

test("every navigation entry has a page, and every page is in the navigation", () => {
  assert.ok(navIds.length >= 10);
  for (const id of navIds) assert.ok(existsSync(join(site, `${id}.html`)), `${id}.html missing`);
  for (const p of pages) assert.ok(navIds.includes(p.replace(/\.html$/, "")), `${p} is not in NAV`);
});

for (const p of pages) {
  test(`${p}: data-page, title, local links and scripts`, () => {
    const html = readFileSync(join(site, p), "utf8");
    assert.match(html, new RegExp(`data-page="${p.replace(/\.html$/, "")}"`));
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.match(html, /<html lang="tr">/);
    for (const [, url] of html.matchAll(/(?:href|src)="([^"#:]+)(?:#[^"]*)?"/g)) {
      if (url.startsWith("vendor/")) continue; // copied from node_modules at build time
      assert.ok(existsSync(join(site, url)), `${p}: ${url} does not exist`);
    }
    // every runnable box closes properly (an unclosed <pre> would swallow the page)
    assert.equal((html.match(/<pre/g) || []).length, (html.match(/<\/pre>/g) || []).length, `${p}: unbalanced <pre>`);
  });
}

// The English twin of every page: same file name under en/, lang="en", same sections and the same SQL boxes,
// so that the language switch can jump to the same section and every box behaves the same in both languages.
const h2s = (html) => (html.match(/<h2[\s>]/g) || []).length;
const boxes = (html) => [...html.matchAll(/<pre class="sql[^"]*"([^>]*)>([\s\S]*?)<\/pre>/g)].map((m) => m[1].replace(/data-title="[^"]*"/, "") + m[2]);
const answers = (html) => [...html.matchAll(/data-answer="(\d)"/g)].map((m) => m[1]);
for (const p of pages) {
  test(`en/${p}: lang, data-page, links, same sections and SQL boxes as ${p}`, () => {
    const enPath = join(site, "en", p);
    assert.ok(existsSync(enPath), `en/${p} missing`);
    const tr = readFileSync(join(site, p), "utf8"), en = readFileSync(enPath, "utf8");
    assert.match(en, /<html lang="en">/);
    assert.match(en, new RegExp(`data-page="${p.replace(/\.html$/, "")}"`));
    for (const [, url] of en.matchAll(/(?:href|src)="([^"#:]+)(?:#[^"]*)?"/g)) {
      if (url.startsWith("../vendor/")) continue;
      assert.ok(existsSync(join(site, "en", url)), `en/${p}: ${url} does not exist`);
    }
    assert.equal(h2s(en), h2s(tr), `en/${p}: number of sections`);
    assert.deepEqual(boxes(en), boxes(tr), `en/${p}: SQL boxes differ`);
    assert.deepEqual(answers(en), answers(tr), `en/${p}: quiz answers differ`);
  });
}

test("splitSQL splits like the notebook's _split_sql", () => {
  assert.deepEqual(splitSQL("SELECT 1; SELECT ';' -- x;\n; /* ; */ SELECT 2;"), ["SELECT 1", "SELECT ';' -- x;", "/* ; */ SELECT 2"]);
  // DELIMITER, as in the mysql client: a trigger body keeps its own semicolons
  assert.deepEqual(splitSQL("DELIMITER //\nCREATE TRIGGER t BEFORE INSERT ON x FOR EACH ROW BEGIN SET NEW.a = 1; END//\nDELIMITER ;\nSELECT 2;"),
    ["CREATE TRIGGER t BEFORE INSERT ON x FOR EACH ROW BEGIN SET NEW.a = 1; END", "SELECT 2"]);
  assert.deepEqual(splitSQL("SELECT 'it\\'s; ok', `a;b` FROM t # c;\nWHERE 1; SELECT 3"), ["SELECT 'it\\'s; ok', `a;b` FROM t # c;\nWHERE 1", "SELECT 3"]);
  assert.deepEqual(splitSQL("-- only a comment\n;"), []);
  // a comment after ';' on the same line stays with its statement
  assert.deepEqual(splitSQL("SET x = 1;   -- why\nSELECT 2;"), ["SET x = 1 -- why", "SELECT 2"]);
});

test("number normalization matches Python's Decimal.quantize(ROUND_HALF_EVEN)", () => {
  assert.equal(quantize2("55.0"), "55.00");
  assert.equal(quantize2(3), "3.00");
  assert.equal(quantize2("33250.000000000000"), "33250.00");
  assert.equal(quantize2("2.345"), "2.34");
  assert.equal(quantize2("2.355"), "2.36");
  assert.equal(quantize2("2.3451"), "2.35");
  assert.equal(quantize2("-1.005"), "-1.00");
  assert.equal(quantize2("9.999"), "10.00");
  assert.equal(pyDumps([["a", null], ["ş"]]), '[["a", null], ["\\u015f"]]');
  assert.equal(commandTag("insert into t values (1)", 1), "INSERT: Query OK, 1 row affected");
  assert.equal(commandTag("DELETE FROM t", 3), "DELETE: Query OK, 3 rows affected");
  assert.equal(commandTag("CREATE OR REPLACE VIEW v AS SELECT 1", 0), "CREATE VIEW: Query OK");
});

test("result captions come from the statement's own comment", () => {
  assert.equal(caption("-- the plan\nEXPLAIN SELECT 1"), "the plan");
  assert.equal(caption("SELECT COUNT(*) FROM EMPLOYEE -- Q21"), "Q21");
  assert.equal(caption("SELECT '--' AS x"), "SELECT '--' AS x");
});

test("every quiz data-answer is within the bounds of its options (TR and EN)", () => {
  for (const dir of ["", "en"]) {
    for (const p of pages) {
      const html = readFileSync(join(site, dir, p), "utf8");
      for (const m of html.matchAll(/<div class="quiz"[^>]*data-answer="(\d+)"[^>]*>([\s\S]*?)<\/ol>/g)) {
        const ans = Number(m[1]);
        const count = (m[2].match(/<li\b/g) || []).length;
        assert.ok(ans >= 1 && ans <= count, `${dir ? dir + "/" : ""}${p}: data-answer=${ans} out of range (1..${count})`);
      }
    }
  }
});

test("every term-glance data-sec matches an h2/h3 heading on the same page", () => {
  const decode = (s) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  for (const dir of ["", "en"]) {
    for (const p of pages) {
      const html = readFileSync(join(site, dir, p), "utf8");
      const heads = [...html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)]
        .map((m) => decode(m[1].replace(/<[^>]+>/g, "")).trim());
      for (const m of html.matchAll(/<dt\s+data-sec="([^"]+)"/g)) {
        const sec = decode(m[1]);
        assert.ok(heads.some((h) => h.startsWith(sec)), `${dir ? dir + "/" : ""}${p}: data-sec "${sec}" matches no heading`);
      }
    }
  }
});

test("every interactive exercise loader button targets an existing widget on its page", () => {
  const targets = [
    ["data-calc", 'id="index-calc"'],
    ["data-bptree", 'id="bptree"'],
    ["data-sched", 'id="schedule-tool"'],
    ["data-block-calc", 'id="block-calc"'],
    ["data-hash", 'id="hash-sim"'],
    ["data-nf-attrs", 'id="nf-tool"'],
  ];
  for (const dir of ["", "en"]) {
    for (const p of pages) {
      const html = readFileSync(join(site, dir, p), "utf8");
      for (const [attr, hostId] of targets) {
        if (html.includes(`${attr}=`)) {
          assert.ok(html.includes(hostId), `${dir ? dir + "/" : ""}${p}: uses ${attr} without ${hostId}`);
        }
      }
    }
  }
});

test("every relative ES module import under site/js resolves to an existing file", () => {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const full = join(d, e.name);
    return e.isDirectory() ? walk(full) : e.name.endsWith(".js") ? [full] : [];
  });
  for (const file of walk(join(site, "js"))) {
    const src = readFileSync(file, "utf8");
    const dir = join(file, "..");
    for (const m of src.matchAll(/^import\s+(?:[^'"]+\s+from\s+)?["'](\.[^"']+)["']/gm)) {
      assert.ok(existsSync(join(dir, m[1])), `${file}: broken import ${m[1]}`);
    }
  }
});

test("every static #hash anchor resolves to an existing id or heading slug", () => {
  const slug = (s) => s.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
  const decode = (s) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const idsOf = (html) => {
    const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
    for (const m of html.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)) {
      ids.add(slug(decode(m[1].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim()));
    }
    return ids;
  };
  for (const dir of ["", "en"]) {
    for (const p of pages) {
      const html = readFileSync(join(site, dir, p), "utf8");
      for (const m of html.matchAll(/href="([^"#]*?)#([^"]+)"/g)) {
        const target = m[1] || p, hash = m[2];
        if (target.startsWith("http") || target === "er-studio.html" || (target === "notebook.html" && /^ex\d+$/.test(hash))) continue;
        const ids = idsOf(readFileSync(join(site, dir, target), "utf8"));
        assert.ok(ids.has(hash), `${dir ? dir + "/" : ""}${p}: broken anchor ${m[1]}#${hash}`);
      }
    }
  }
});

test("no page skips heading levels (WCAG heading hierarchy, TR and EN)", () => {
  for (const dir of ["", "en"]) {
    for (const p of pages) {
      const html = readFileSync(join(site, dir, p), "utf8");
      let prev = 0;
      for (const m of html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)) {
        const lvl = Number(m[1]);
        if (prev) assert.ok(lvl <= prev + 1, `${dir ? dir + "/" : ""}${p}: heading skips h${prev} -> h${lvl}`);
        prev = lvl;
      }
    }
  }
});

test("every page has balanced <details>/<template> tags and non-empty meta description (TR and EN)", () => {
  for (const dir of ["", "en"]) {
    for (const p of pages) {
      const html = readFileSync(join(site, dir, p), "utf8");
      const name = `${dir ? dir + "/" : ""}${p}`;
      assert.match(html, /<meta name="description" content="[^"]{20,}">/, `${name}: missing or short meta description`);
      assert.equal((html.match(/<details\b/g) || []).length, (html.match(/<\/details>/g) || []).length, `${name}: unbalanced <details>`);
      assert.equal((html.match(/<template\b/g) || []).length, (html.match(/<\/template>/g) || []).length, `${name}: unbalanced <template>`);
    }
  }
});

test("CSS keeps full-bleed rail layout and avoids transition: all", () => {
  const css = readFileSync(join(site, "css", "style.css"), "utf8");
  assert.doesNotMatch(css, /transition\s*:\s*all\b/i, "avoid transition: all in style.css");
  assert.match(css, /\.main\.has-rail\s*\{[^}]*max-width:\s*none/, ".main.has-rail should stay full-bleed so the TOC rail sits flush on the right");
});

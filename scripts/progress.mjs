#!/usr/bin/env node
// Read-only progress report over one piano-by-ear profile database.
//
// The research behind this report: in-session gains are performance, not
// learning. Progress is judged only on NEXT-DAY FIRST ATTEMPTS, so every
// section below groups by local calendar day and, where it matters, by the
// first time something was seen that day (or, for isolated intervals, the
// first time in a SITTING -- see buildSittings() below).
//
// Never writes: opens with node:sqlite's `readOnly` option when the
// installed Node supports it, and issues no INSERT/UPDATE/DDL regardless.
//
// Every percentage in this report prints its sample size beside it, either
// as "NN% (n=K)" (pctN) or as an adjoining n/offered column.
//
// Usage: node scripts/progress.mjs [--db <path>] [--days N]
import { DatabaseSync } from 'node:sqlite';
import { homedir } from 'node:os';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseKey, diatonicIn } from '../src/keyblock.js';
import { recordSecure } from '../src/engine.js';

// ---------- args & db path ----------
function parseArgs(argv) {
  const out = { db: null, days: 14 };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--db') out.db = argv[++i];
    else if (argv[i] === '--days') out.days = Number(argv[++i]);
  }
  return out;
}
const args = parseArgs(process.argv.slice(2));

function defaultDbPath() {
  const userFile = join(homedir(), '.piano-by-ear', 'current-user');
  let name = 'Caleb';
  if (existsSync(userFile)) {
    const s = readFileSync(userFile, 'utf8').trim();
    if (s) name = s;
  }
  return join(homedir(), '.piano-by-ear', 'profiles', `${name}.db`);
}
const dbPath = args.db || defaultDbPath();

function openReadOnly(path) {
  try {
    return new DatabaseSync(path, { readOnly: true });
  } catch (err) {
    // Older node:sqlite builds may not know the `readOnly` option. Fall
    // back to a plain open -- this script never issues a write regardless.
    if (/unknown option|readonly/i.test(err?.message || '')) return new DatabaseSync(path);
    throw err;
  }
}
const db = openReadOnly(dbPath);

// ---------- schema guards ----------
const tableInfoCache = new Map();
function tableColumns(table) {
  if (!tableInfoCache.has(table)) {
    tableInfoCache.set(table, new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((r) => r.name)));
  }
  return tableInfoCache.get(table);
}
const hasColumn = (table, name) => tableColumns(table).has(name);
const hasTable = (name) => !!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(name);
const col = (table, name) => (hasColumn(table, name) ? name : `NULL AS ${name}`);

// ---------- utilities ----------
function localDay(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function windowStartMs(days) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - (days - 1));
  return start.getTime();
}
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
function median(xs) {
  if (!xs.length) return null;
  const s = xs.slice().sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
const pct = (x) => (x === null || Number.isNaN(x) ? '--' : `${(x * 100).toFixed(0)}%`);
const num = (x, d = 2) => (x === null || Number.isNaN(x) ? '--' : x.toFixed(d));
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
// Every percentage prints its own n beside it: "83% (n=12)".
const pctN = (xs) => (xs.length ? `${pct(mean(xs))} (n=${xs.length})` : '-- (n=0)');
// Stage's judgment of a note overrides raw pitch-correctness when present.
const effCorrect = (r) => (r.credit !== null && r.credit !== undefined ? r.credit : r.correct);

function groupBy(rows, keyFn) {
  const m = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return m;
}

function printTable(title, header, rows) {
  console.log(`\n${title}`);
  if (!rows.length) {
    console.log('(no data)');
    return;
  }
  const widths = header.map((h, i) => Math.max(String(h).length, ...rows.map((r) => String(r[i]).length)));
  const line = (cells) => cells.map((c, i) => String(c).padEnd(widths[i])).join('  ');
  console.log(line(header));
  console.log(widths.map((w) => '-'.repeat(w)).join('  '));
  for (const r of rows) console.log(line(r));
}

const cutoff = windowStartMs(args.days);

// A SITTING merges sessions whose start falls within 30 minutes of the
// previous session's end (matches src/drill.js kv `carry`, CARRY_MS). Built
// from the DB's full history so a merge chain isn't cut by the report
// window; callers filter the resulting sittings/sittingOf to the window.
const CARRY_MS = 30 * 60 * 1000;
function buildSittings() {
  const sessions = db.prepare('SELECT id, started_at, ended_at FROM sessions ORDER BY started_at ASC').all();
  const sittingOf = new Map(); // session id -> sitting key (its first session's id)
  const sittings = []; // [{ key, sessions: [...] }]
  let current = null;
  let prevEnd = null;
  for (const s of sessions) {
    if (!current || s.started_at - prevEnd > CARRY_MS) {
      current = { key: s.id, sessions: [] };
      sittings.push(current);
    }
    current.sessions.push(s);
    sittingOf.set(s.id, current.key);
    prevEnd = s.ended_at ?? s.started_at;
  }
  return { sittingOf, sittings };
}
const { sittingOf, sittings } = buildSittings();

// phrase_id -> collection, merged from all three corpus files ('other' if
// a phrase_id isn't found in any of them -- e.g. a rebuilt corpus).
function loadCorpusCollectionMap() {
  const corpusDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'corpus');
  const map = new Map();
  for (const file of ['phrases.json', 'hymns.json', 'poly.json']) {
    const p = join(corpusDir, file);
    if (!existsSync(p)) continue;
    try {
      for (const item of JSON.parse(readFileSync(p, 'utf8'))) {
        if (item.id) map.set(item.id, item.collection || 'other');
      }
    } catch {
      // Corrupt/unreadable corpus file: collections from it just fall back to 'other'.
    }
  }
  return map;
}
const collectionOf = (map, phraseId) => map.get(phraseId) || 'other';

// ================= 0. Notes in context =================
// THE SECTION THAT MATCHES THE GOAL. The drill's terminal skill is hearing a
// line and playing it, not naming intervals -- and over 2026-09-05..12 every
// interval class was 20-37 points worse inside a phrase than asked cold,
// including the ones already at ceiling in isolation (the whole step: 92%
// cold, 69% in a phrase). Isolated precision is not the constraint anywhere.
// What the material is actually made of: 68% of graded passage notes are a
// half or whole step from the note before, and 72% of passage errors are off
// by one or two semitones. That is scale-degree placement -- which degree of
// the key am I on -- not interval sizing. So this section leads, and section
// 1 (isolated intervals) is kept below as a diagnostic floor, not a target.
function section0() {
  console.log('\n=== 0. Notes in context (scale-degree placement inside a phrase) ===');
  const rows = db.prepare(`
    SELECT session_id, ts, anchor, target, played, velocity, correct, kind,
           ${col('attempts', 'question')}, ${col('attempts', 'voice')}, ${col('attempts', 'key')}
    FROM attempts
    WHERE graded = 1 AND ts >= ? AND anchor IS NOT NULL
    ORDER BY ts ASC`).all(cutoff);
  if (!rows.length) return console.log('(no data)');

  // A question is polyphonic if any of its notes carries a voice above the
  // bass; duo/chorale material is held apart so it cannot swamp the melodic
  // line, which is where the placement question lives.
  const poly = new Set();
  for (const r of rows) if (r.voice !== null && r.voice > 0) poly.add(`${r.session_id}:${r.question}`);
  const isPoly = (r) => poly.has(`${r.session_id}:${r.question}`);
  const width = (r) => Math.abs(r.target - r.anchor);
  const band = (w) => (w === 0 ? null : w <= 2 ? 'step (1-2)' : w <= 7 ? 'leap (3-7)' : 'wide (8+)');
  // FIRST ASKINGS ONLY. A retry or a correction is a phrase heard seconds
  // ago, and a variant is a transposed re-asking -- a transfer probe, scored
  // in section 2. Mixing either in makes this measure move for reasons that
  // are not placement (2026-09-12: variants alone pulled the period down 7
  // points). Same rule as PhraseBank.record: only qkind 'passage' counts.
  const inPhrase = (r) => r.kind === 'passage';
  const isolated = (r) => r.kind === 'interval' || r.kind === 'round' || r.kind === 'discrimination';

  // --- the context penalty -------------------------------------------------
  const BANDS = ['step (1-2)', 'leap (3-7)', 'wide (8+)'];
  const penalty = BANDS.map((b) => {
    const iso = rows.filter((r) => isolated(r) && band(width(r)) === b).map((r) => r.correct);
    const psg = rows.filter((r) => inPhrase(r) && band(width(r)) === b).map((r) => r.correct);
    const gap = iso.length && psg.length ? Math.round((mean(psg) - mean(iso)) * 100) : null;
    return [b, pctN(iso), pctN(psg), gap === null ? '--' : signed(gap)];
  });
  printTable('The context penalty: the same interval asked cold vs. inside a phrase (first askings)',
    ['interval', 'isolated', 'in a phrase', 'gap'], penalty);

  // --- the 68%: steps and seconds in a melodic line, by day ----------------
  const steps = rows.filter((r) => inPhrase(r) && !isPoly(r) && width(r) >= 1 && width(r) <= 2);
  const leaps = rows.filter((r) => inPhrase(r) && !isPoly(r) && width(r) >= 3 && width(r) <= 7);
  const days = [...new Set(rows.filter(inPhrase).map((r) => localDay(r.ts)))].sort();
  printTable('Melodic (mono) passage notes by day -- steps are ~2/3 of all the material there is',
    ['day', 'step (1-2)', 'leap (3-7)'],
    days.map((d) => [d,
      pctN(steps.filter((r) => localDay(r.ts) === d).map((r) => r.correct)),
      pctN(leaps.filter((r) => localDay(r.ts) === d).map((r) => r.correct))]));

  // --- the wrong note: still a degree of the key, or lost? -----------------
  // The distinction the `key` column was added for. An in-key wrong note is
  // the right degree-space and the wrong degree; an out-of-key one is lost.
  // The target's own in-key rate is printed beside it as the base rate --
  // without it "most wrong notes are in the key" says nothing, because most
  // RIGHT notes are too.
  const keyed = rows.filter((r) => inPhrase(r) && r.key && parseKey(r.key));
  if (!keyed.length) {
    console.log('\nWrong notes: in the key or out of it');
    console.log('(no data -- attempts.key was added 2026-09-12; this fills from the next session on)');
  } else {
    const kdays = [...new Set(keyed.map((r) => localDay(r.ts)))].sort();
    printTable('Wrong notes: still a degree of the key, or lost?',
      ['day', 'wrong notes', 'wrong but in key', 'targets in key (base rate)'],
      kdays.map((d) => {
        const list = keyed.filter((r) => localDay(r.ts) === d);
        const wrong = list.filter((r) => !r.correct && r.velocity > 0);
        return [d, wrong.length,
          pctN(wrong.map((r) => (diatonicIn(r.played, parseKey(r.key)) ? 1 : 0))),
          pctN(list.map((r) => (diatonicIn(r.target, parseKey(r.key)) ? 1 : 0)))];
      }));
  }

  leapContext();
}

// --- a leap is heard through what came before it --------------------------
// A sixth that completes a triad, or a leap whose note continues a stepwise
// line from two notes back (a compound melody), is not the same ask as a bare
// sixth -- 2026-09-10..10-10: 3-5 semitones bare 57% (n=148), line 71%, chord
// 77%; sixths bare 24% (n=17), chord 57% (n=14). Hearing it that way IS the
// skill, so the drill does not change; the READING does, because a per-
// interval trend in phrases moves with the mix (bare sixths 61% -> 40% of
// sixths between two halves). Counted strictly: FIRST ASKINGS, one voice at a
// time, MID-LINE (the previous note of the same voice is the anchor and was
// played right). Variants, chains, voice entries and notes after a miss are
// out -- including them is what made M6 "in phrases" read 54% -> 77% on
// 10-07 when the strict count was 54% -> 57%.
const TRIADS = [];
for (let r = 0; r < 12; r += 1) {
  TRIADS.push([r, (r + 4) % 12, (r + 7) % 12], [r, (r + 3) % 12, (r + 7) % 12]);
}
const pc = (m) => ((m % 12) + 12) % 12;
function leapContextOf(twoBack, prev, target) {
  const d = Math.abs(target - twoBack);
  if (d >= 1 && d <= 2) return 'line';
  const set = [pc(twoBack), pc(prev), pc(target)];
  return TRIADS.some((t) => set.every((x) => t.includes(x))) ? 'chord' : 'bare';
}
const LEAP_BANDS = [[3, 5, '3-5'], [6, 7, '6-7 (tritone, 5th)'], [8, 9, '8-9 (sixths)'], [10, 12, '10-12']];

function leapContext() {
  if (!hasColumn('attempts', 'position')) return;
  const rows = db.prepare(`
    SELECT session_id, question, ts, anchor, target, correct, position, ${col('attempts', 'voice')}
    FROM attempts
    WHERE graded = 1 AND first_attempt = 1 AND kind = 'passage' AND ts >= ? AND position IS NOT NULL
    ORDER BY session_id, question, voice, position, ts`).all(cutoff);
  const lines = groupBy(rows, (r) => `${r.session_id}:${r.question}:${r.voice ?? 0}`);
  const leaps = [];
  for (const list of lines.values()) {
    const seq = [];
    for (const r of list) if (!seq.length || seq[seq.length - 1].position !== r.position) seq.push(r);
    for (let i = 2; i < seq.length; i += 1) {
      const [two, prev, r] = [seq[i - 2], seq[i - 1], seq[i]];
      if (prev.target !== r.anchor || !prev.correct) continue;
      const w = Math.abs(r.target - r.anchor);
      const band = LEAP_BANDS.find(([lo, hi]) => w >= lo && w <= hi);
      if (!band) continue;
      leaps.push({ ts: r.ts, band: band[2], ctx: leapContextOf(two.target, prev.target, r.target), correct: r.correct });
    }
  }
  const CTX = ['line', 'chord', 'bare'];
  const cells = (list) => [
    ...CTX.map((c) => pctN(list.filter((l) => l.ctx === c).map((l) => l.correct))),
    list.length ? pct(list.filter((l) => l.ctx === 'bare').length / list.length) : '--'];
  const header = ['line (step from 2 back)', 'chord (one triad)', 'bare', 'bare share'];
  printTable('Leaps by what came before them (first askings, one voice, mid-line, previous note right)',
    ['leap', ...header],
    LEAP_BANDS.map(([, , name]) => [name, ...cells(leaps.filter((l) => l.band === name))]));

  // Weekly, counting back from the newest day: a day holds too few leaps.
  if (!leaps.length) return;
  const dayMs = (ts) => Date.parse(`${localDay(ts)}T00:00:00`);
  const newest = Math.max(...leaps.map((l) => dayMs(l.ts)));
  const weeks = groupBy(leaps, (l) => Math.floor((newest - dayMs(l.ts)) / (7 * 86400000)));
  printTable('Leaps (3-12) by week -- read a trend inside one context, never across the mix',
    ['week', ...header],
    [...weeks.keys()].sort((a, b) => b - a).map((k) => {
      const list = weeks.get(k);
      const days = list.map((l) => localDay(l.ts)).sort();
      return [`${days[0]}..${days[days.length - 1]}`, ...cells(list)];
    }));
}

// ================= 1. Isolated intervals =================
function section1() {
  console.log('\n=== 1. Isolated intervals -- a diagnostic floor, NOT the goal (see section 0) ===');
  const rows = db.prepare(`
    SELECT session_id, ts, anchor, target, played, velocity, correct, ${col('attempts', 'credit')}
    FROM attempts
    WHERE kind IN ('interval','round','discrimination','remediation') AND graded = 1 AND ts >= ?
    ORDER BY ts ASC`).all(cutoff);

  const seen = new Set();
  const firstOfDay = [];
  for (const r of rows) {
    const sitting = sittingOf.get(r.session_id) ?? r.session_id;
    const signedInterval = r.target - r.anchor;
    const key = `${sitting}|${signedInterval}`;
    if (seen.has(key)) continue;
    seen.add(key);
    firstOfDay.push({
      day: localDay(r.ts), signedInterval, correct: effCorrect(r), velocity: r.velocity,
      playedInterval: r.played - r.anchor,
    });
  }

  console.log(`Overall accuracy: ${pctN(firstOfDay.map((r) => r.correct))}`);

  const byInterval = new Map();
  for (const r of firstOfDay) {
    if (!byInterval.has(r.signedInterval)) byInterval.set(r.signedInterval, []);
    byInterval.get(r.signedInterval).push(r);
  }

  // General confusion table: for any asked interval with >=3 misses, whatever was most often played instead.
  const confRows = [];
  // Derived pairs: restrict the "wrong note" to the same sign and within 2
  // semitones of width (e.g. -5 played as -7) -- the specific near-miss
  // pattern the day-by-day table below tracks.
  const derivedPairs = [];
  for (const [interval, list] of [...byInterval.entries()].sort((a, b) => a[0] - b[0])) {
    const misses = list.filter((r) => !r.correct);
    if (misses.length < 3) continue;
    const withNote = misses.filter((m) => m.velocity > 0);
    if (withNote.length) {
      const counts = new Map();
      for (const m of withNote) counts.set(m.playedInterval, (counts.get(m.playedInterval) || 0) + 1);
      const [topInterval, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      confRows.push([signed(interval), misses.length, signed(topInterval), topCount]);

      const near = [...counts.entries()].filter(
        ([played]) => played !== interval && interval !== 0 && Math.sign(played) === Math.sign(interval)
          && Math.abs(Math.abs(played) - Math.abs(interval)) <= 2,
      ).sort((a, b) => b[1] - a[1])[0];
      if (near) derivedPairs.push({ asked: interval, wrong: near[0], misses: near[1] });
    } else {
      confRows.push([signed(interval), misses.length, 'no note played', misses.length]);
    }
  }
  printTable('Paired confusions (asked interval with >=3 misses, any wrong note)', ['interval', 'misses', 'top wrong', 'count'], confRows);

  const topPairs = derivedPairs.sort((a, b) => b.misses - a.misses).slice(0, 6);
  const pairsHeader = topPairs.map((p) => [signed(p.asked), signed(p.wrong), p.misses]);
  printTable('Derived confusion pairs (same sign, width within 2 semitones; top 6 by miss count)', ['asked', 'wrong', 'misses'], pairsHeader);

  const days = [...new Set(firstOfDay.map((r) => r.day))].sort();
  const pairRows = days.map((day) => [
    day,
    ...topPairs.map((p) => pctN(firstOfDay.filter((r) => r.day === day && r.signedInterval === p.asked).map((r) => r.correct))),
  ]);
  const pairCols = ['day', ...topPairs.map((p) => `${signed(p.asked)} (vs ${signed(p.wrong)})`)];
  printTable('Derived pairs, day-by-day first-attempt accuracy on the asked interval', pairCols, pairRows);
}

// ================= 2. Passages =================
function section2() {
  console.log('\n=== 2. Passages (first encounter of each phrase per day) ===');
  const rows = db.prepare(`
    SELECT ts, phrase_id, notes, exact, intervals, direction, near, ${col('passages', 'pitch_clean')}
    FROM passages WHERE qkind = 'passage' ORDER BY ts ASC`).all();

  const rungScore = (r) => {
    const pitch = r.notes > 0 ? r.exact / r.notes : 0;
    const shape = r.intervals > 0 ? 0.5 * (r.near / r.intervals) + 0.25 * (r.direction / r.intervals) : 0;
    return pitch + shape;
  };
  const pitchClean = (r) => (r.pitch_clean !== null && r.pitch_clean !== undefined ? r.pitch_clean : (r.exact === r.notes ? 1 : 0));

  const firstPassageOf = new Map(); // phrase_id -> first 'passage' row ever (rows is ts-ascending)
  for (const r of rows) if (!firstPassageOf.has(r.phrase_id)) firstPassageOf.set(r.phrase_id, r);

  const perPhraseDay = new Map(); // phrase_id -> Map(day -> first row that day, over ALL history)
  for (const r of rows) {
    const day = localDay(r.ts);
    if (!perPhraseDay.has(r.phrase_id)) perPhraseDay.set(r.phrase_id, new Map());
    const m = perPhraseDay.get(r.phrase_id);
    if (!m.has(day)) m.set(day, r);
  }

  const byDay = new Map();
  const savingsByDay = new Map();
  for (const dayMap of perPhraseDay.values()) {
    const days = [...dayMap.keys()].sort();
    const baseDay = days[0];
    const baseScore = rungScore(dayMap.get(baseDay));
    for (const day of days) {
      const r = dayMap.get(day);
      if (r.ts < cutoff) continue;
      if (!byDay.has(day)) byDay.set(day, []);
      byDay.get(day).push(r);
      if (day !== baseDay) {
        if (!savingsByDay.has(day)) savingsByDay.set(day, []);
        savingsByDay.get(day).push(rungScore(r) - baseScore);
      }
    }
  }

  const days = [...byDay.keys()].sort();
  const rowsOut = days.map((day) => {
    const list = byDay.get(day);
    return [day, list.length, pctN(list.map(pitchClean)), num(mean(list.map(rungScore))), num(mean(list.map((r) => r.notes)), 1)];
  });
  printTable('Passages by day', ['day', 'n', 'pitch-clean', 'mean rung', 'mean len'], rowsOut);

  const savingsDays = [...savingsByDay.keys()].sort();
  const savingsRows = savingsDays.map((day) => [day, num(mean(savingsByDay.get(day))), savingsByDay.get(day).length]);
  printTable('Savings on re-encounter (later-day score - own first-day score)', ['day', 'mean savings', 'n'], savingsRows);

  // DID HE HEAR IT? A note missed and then caught -- gone back for before the
  // next note was due -- says the ear noticed, whatever the hands did. It is
  // the amateur recovery and it is the good kind: the professional one (play
  // on, get back onto the line later) is `recovered`, and it is silent about
  // whether anything was noticed at all. Rows before 2026-09-11 have no
  // catches because the drill threw those presses away unread.
  if (hasColumn('passages', 'self_corrected')) {
    const scRows = db.prepare(`
      SELECT ts, notes, exact, self_corrected FROM passages
      WHERE exact < notes AND qkind IN ('passage', 'retry') AND ts >= ?`).all(cutoff);
    const byScDay = groupBy(scRows, (r) => localDay(r.ts));
    const scDays = [...byScDay.keys()].sort();
    const scOut = scDays.map((day) => {
      const list = byScDay.get(day);
      const missed = list.reduce((a, r) => a + (r.notes - r.exact), 0);
      const caught = list.reduce((a, r) => a + (r.self_corrected || 0), 0);
      const anyCaught = list.filter((r) => (r.self_corrected || 0) > 0).length;
      return [day, list.length, missed, caught, missed ? `${Math.round((100 * caught) / missed)}%` : '-', `${anyCaught}/${list.length}`];
    });
    printTable('Notes caught (missed, then gone back for before the next note was due)',
      ['day', 'failed passages', 'missed notes', 'caught', 'caught rate', 'passages with a catch'], scOut);
  }

  // THE JUDGMENT WINDOW -- the other half of error detection. The catch above
  // is ONLINE monitoring: noticing in time to act, mid-phrase, under the
  // pulse. This is REFLECTION: two seconds of silence with no pulse at all.
  // They come apart, and the direction that matters is a player who barrels
  // on in tempo (no catch) but knows perfectly well afterwards which note was
  // wrong. A catch proves he noticed; the absence of one proves nothing, so
  // only the window can tell "did not notice" from "noticed and kept going".
  // Read them as a ladder: caught in flight > named on reflection > unnoticed.
  if (hasTable('windows')) {
    const wRows = db.prepare('SELECT ts, passage_clean, missed, caught, pressed, hits, echoes, strays FROM windows WHERE ts >= ?').all(cutoff);
    if (wRows.length > 0) {
      const failed = groupBy(wRows.filter((r) => r.passage_clean !== 1), (r) => localDay(r.ts));
      const clean = groupBy(wRows.filter((r) => r.passage_clean === 1), (r) => localDay(r.ts));
      const wDays = [...new Set([...failed.keys(), ...clean.keys()])].sort();

      printTable('Judgment window after a FAILED passage (the pulse drops; what did he offer?)',
        ['day', 'n', 'named a real miss', 'echoed his own wrong note', 'offered nothing (unnoticed)', 'caught in flight'],
        wDays.map((day) => {
          const list = failed.get(day) || [];
          if (list.length === 0) return [day, 0, '-', '-', '-', '-'];
          return [day, list.length,
            pctN(list.map((r) => (r.hits > 0 ? 1 : 0))),
            pctN(list.map((r) => (r.echoes > 0 ? 1 : 0))),
            pctN(list.map((r) => (r.pressed === 0 ? 1 : 0))),
            list.reduce((a, r) => a + r.caught, 0)];
        }));

      printTable('Judgment window after a CLEAN passage (it follows those too, so arrival is never the verdict)',
        ['day', 'n', 'false alarm', 'correct rejection'],
        wDays.map((day) => {
          const list = clean.get(day) || [];
          if (list.length === 0) return [day, 0, '-', '-'];
          return [day, list.length,
            pctN(list.map((r) => (r.pressed > 0 ? 1 : 0))),
            pctN(list.map((r) => (r.pressed === 0 ? 1 : 0)))];
        }));
      console.log('(an ECHO is him naming the wrong note he actually played: on reflection he still hears it as right --');
      console.log(' a representation problem, not a fumble, and the one cell worth acting on)');
    }
  }

  // Variants: does a passage nailed and then re-shaped (new key/transposition/mode) transfer?
  const variantRows = db.prepare(`
    SELECT ts, phrase_id, notes, exact, ${col('passages', 'pitch_clean')}
    FROM passages WHERE qkind = 'variant' AND ts >= ? ORDER BY ts ASC`).all(cutoff);
  const byDayVariant = groupBy(variantRows, (r) => localDay(r.ts));
  const variantDays = [...byDayVariant.keys()].sort();
  const variantRowsOut = variantDays.map((day) => {
    const list = byDayVariant.get(day);
    const firstPassageClean = list
      .map((r) => firstPassageOf.get(r.phrase_id))
      .filter((r) => r !== undefined)
      .map(pitchClean);
    return [day, list.length, pctN(list.map(pitchClean)), pctN(firstPassageClean)];
  });
  const variantCols = ['day', 'n', 'variant pitch-clean', 'first-asking pitch-clean'];
  printTable('Variants by day (transfer: variant pitch-clean vs. the same phrase\'s first passage-asking)', variantCols, variantRowsOut);

  // Pitch-clean by corpus collection, per day (same population as "Passages by day" above).
  const collectionMap = loadCorpusCollectionMap();
  const collections = [...new Set([...byDay.values()].flat().map((r) => collectionOf(collectionMap, r.phrase_id)))].sort();
  const collRows = days.map((day) => {
    const list = byDay.get(day);
    return [day, ...collections.map((c) => pctN(list.filter((r) => collectionOf(collectionMap, r.phrase_id) === c).map(pitchClean)))];
  });
  printTable('Pitch-clean by collection, by day', ['day', ...collections], collRows);
}

// ================= 3. Retry loop =================
function section3() {
  console.log('\n=== 3. Retry loop ===');
  const rows = db.prepare(`
    SELECT session_id, phrase_id, ts, clean FROM passages
    WHERE qkind = 'retry' AND ts >= ? ORDER BY ts ASC`).all(cutoff);

  const perDay = new Map();
  const lastOfGroup = new Map(); // session_id|phrase_id -> last retry row (rows arrive in ts order)
  for (const r of rows) {
    const day = localDay(r.ts);
    if (!perDay.has(day)) perDay.set(day, { retries: 0, nailed: 0 });
    const d = perDay.get(day);
    d.retries += 1;
    if (r.clean) d.nailed += 1;
    lastOfGroup.set(`${r.session_id}|${r.phrase_id}`, r);
  }
  const restedByDay = new Map();
  for (const last of lastOfGroup.values()) {
    if (!last.clean) {
      const day = localDay(last.ts);
      restedByDay.set(day, (restedByDay.get(day) || 0) + 1);
    }
  }

  const days = [...perDay.keys()].sort();
  const rowsOut = days.map((day) => {
    const d = perDay.get(day);
    return [day, d.retries, d.nailed, restedByDay.get(day) || 0];
  });
  printTable('Retries by day', ['day', 'retries', 'nailed', 'rested'], rowsOut);

  // HISTORICAL. The judge window was removed on 2026-09-11, when the drill
  // adopted its one rule: no note is played that the player is not being
  // asked to play back, and a window cannot be opened without a sound that
  // opens it. These tables describe sessions recorded before that; they will
  // not grow. See the rule at the top of src/drill.js.
  if (!hasTable('judgments')) return;
  // learning: one of the first judge windows, before the player had ever
  // pressed in one -- not evidence, so it is excluded from the rates below
  // and reported as its own count. Missing column = guarded to 0 (not learning).
  const jrows = db.prepare(`
    SELECT ts, guessed, hit, ${col('judgments', 'passage_clean')}, ${col('judgments', 'learning')}
    FROM judgments WHERE ts >= ? ORDER BY ts ASC`).all(cutoff);
  if (jrows.length === 0) return; // nothing in range: the window is gone

  if (!hasColumn('judgments', 'passage_clean')) {
    const perJDay = groupBy(jrows, (r) => localDay(r.ts));
    const jdays = [...perJDay.keys()].sort();
    const jRowsOut = jdays.map((day) => {
      const list = perJDay.get(day);
      const evidence = list.filter((r) => !r.learning);
      const guessedRows = evidence.filter((r) => r.guessed);
      const learningN = list.filter((r) => r.learning).length;
      return [day, list.length, pctN(evidence.map((r) => r.guessed)), pctN(guessedRows.map((r) => r.hit)), learningN];
    });
    printTable('Judgments by day (after failed passages)', ['day', 'offered', 'guessed rate', 'hit rate', 'learning windows'], jRowsOut);
    console.log('(passage_clean column not present in this database yet -- all judgments assumed to follow failed passages)');
    return;
  }

  // passage_clean is 1 for judgments that followed a clean passage (sampled
  // at 50%); 0 or NULL (legacy rows, pre-dating this column) followed a failed one.
  const failed = jrows.filter((r) => r.passage_clean !== 1);
  const clean = jrows.filter((r) => r.passage_clean === 1);
  const byDayFailed = groupBy(failed, (r) => localDay(r.ts));
  const byDayClean = groupBy(clean, (r) => localDay(r.ts));
  const jdays = [...new Set([...byDayFailed.keys(), ...byDayClean.keys()])].sort();

  const failedRowsOut = jdays.map((day) => {
    const list = byDayFailed.get(day) || [];
    const evidence = list.filter((r) => !r.learning);
    const guessedRows = evidence.filter((r) => r.guessed);
    const learningN = list.filter((r) => r.learning).length;
    return [day, list.length, pctN(evidence.map((r) => r.guessed)), pctN(guessedRows.map((r) => r.hit)), learningN];
  });
  printTable('Judgments after failed passages, by day', ['day', 'offered', 'guessed rate', 'hit rate', 'learning windows'], failedRowsOut);

  const cleanRowsOut = jdays.map((day) => {
    const list = byDayClean.get(day) || [];
    const evidence = list.filter((r) => !r.learning);
    const learningN = list.filter((r) => r.learning).length;
    return [day, list.length, pctN(evidence.map((r) => r.guessed)), pctN(evidence.map((r) => (r.guessed ? 0 : 1))), learningN];
  });
  printTable('Judgments after clean passages, by day', ['day', 'offered', 'false-alarm rate', 'correct-rejection rate', 'learning windows'], cleanRowsOut);
  console.log('(clean passages sampled at 50%)');
}

// ================= 4. Timing =================
function section4() {
  console.log('\n=== 4. Timing ===');
  const rows = db.prepare(`
    SELECT ts, correct, onset_ms, in_time, dur_ok, ${col('attempts', 'credit')}
    FROM attempts WHERE graded = 1 AND ts >= ? ORDER BY ts ASC`).all(cutoff);
  const perDay = groupBy(rows, (r) => localDay(r.ts));
  const days = [...perDay.keys()].sort();
  const rowsOut = days.map((day) => {
    const list = perDay.get(day);
    const onsets = list.filter((r) => effCorrect(r) && r.onset_ms !== null).map((r) => r.onset_ms);
    const timed = list.filter((r) => r.in_time !== null);
    const defects = list.filter((r) => r.dur_ok === 0).length;
    return [day, num(median(onsets), 0), pctN(timed.map((r) => r.in_time)), defects];
  });
  printTable('Timing by day', ['day', 'median onset ms', 'in-time rate', 'hold defects'], rowsOut);
}

// ================= 4b. Response-start lag =================
// attempts.after_call is the number of beats from the call's LAST RELEASE to
// the response's first note (negative = started during the call), stored on
// every attempt row of a question -- dedupe by (session_id, question). It
// replaced `behind` here on 2026-09-28: `behind` counts from the call's FIRST
// note, so it holds the whole call (a 7-note passage read "7 beats" when he
// started one beat after it ended). Rows before 2026-09-28 have no after_call.
function sectionResponseLag() {
  console.log('\n=== Response-start lag ===');
  if (!hasColumn('attempts', 'after_call')) {
    console.log('(after_call column not present in this database yet)');
    return;
  }
  const KIND_GROUPS = {
    interval: ['interval', 'round', 'discrimination', 'remediation', 'gesture', 'interval chain'],
    passage: ['passage'],
    retry: ['retry'],
    variant: ['variant'],
    round: ['round'],
  };
  const allKinds = [...new Set(Object.values(KIND_GROUPS).flat())];
  const rows = db.prepare(`
    SELECT session_id, question, ts, kind, after_call FROM attempts
    WHERE after_call IS NOT NULL AND kind IN (${allKinds.map(() => '?').join(',')}) AND ts >= ?
    ORDER BY ts ASC`).all(...allKinds, cutoff);

  const seenQ = new Set();
  const perQuestion = [];
  for (const r of rows) {
    const key = `${r.session_id}|${r.question}`;
    if (seenQ.has(key)) continue;
    seenQ.add(key);
    perQuestion.push(r);
  }

  const groupNames = Object.keys(KIND_GROUPS);
  const byDay = groupBy(perQuestion, (r) => localDay(r.ts));
  const days = [...byDay.keys()].sort();
  const header = ['day', ...groupNames.flatMap((g) => [`${g} median`, `${g} n`])];
  const rowsOut = days.map((day) => {
    const list = byDay.get(day);
    const cells = [day];
    for (const g of groupNames) {
      const sub = list.filter((r) => KIND_GROUPS[g].includes(r.kind)).map((r) => r.after_call);
      cells.push(num(median(sub), 1), sub.length);
    }
    return cells;
  });
  printTable('Median response start (beats after the call ENDED; negative = during it), by kind, by day', header, rowsOut);

  // Search time: passages only, median onset_ms of the first graded note
  // per question (position = min position among graded=1 rows).
  const prows = db.prepare(`
    SELECT session_id, question, ts, position, onset_ms FROM attempts
    WHERE kind = 'passage' AND graded = 1 AND onset_ms IS NOT NULL AND ts >= ?
    ORDER BY ts ASC`).all(cutoff);
  const firstNote = new Map(); // session_id|question -> {ts, position, onset_ms}
  for (const r of prows) {
    const key = `${r.session_id}|${r.question}`;
    const cur = firstNote.get(key);
    if (!cur || r.position < cur.position) firstNote.set(key, { ts: r.ts, position: r.position, onset_ms: r.onset_ms });
  }
  const searchByDay = new Map();
  for (const v of firstNote.values()) {
    const day = localDay(v.ts);
    if (!searchByDay.has(day)) searchByDay.set(day, []);
    searchByDay.get(day).push(v.onset_ms);
  }
  const searchDays = [...searchByDay.keys()].sort();
  const searchRows = searchDays.map((day) => [day, num(median(searchByDay.get(day)), 0), searchByDay.get(day).length]);
  printTable('Passage search time (median onset ms of the first graded note), by day', ['day', 'median ms', 'n'], searchRows);
}

// ================= 5. Stage =================
function section5() {
  console.log('\n=== 5. Stage ===');
  if (!hasColumn('attempts', 'stage')) {
    console.log('(stage column not present in this database yet)');
    return;
  }
  const rows = db.prepare(`
    SELECT ts, anchor, target, played, stage FROM attempts
    WHERE graded = 1 AND stage IS NOT NULL AND ts >= ? ORDER BY ts ASC`).all(cutoff);
  const perDay = groupBy(rows, (r) => localDay(r.ts));
  const days = [...perDay.keys()].sort();
  const rowsOut = days.map((day) => {
    const list = perDay.get(day);
    const lastStage = list[list.length - 1].stage;
    const dirRight = list.map((r) => (Math.sign(r.played - r.anchor) === Math.sign(r.target - r.anchor) ? 1 : 0));
    const within2 = list.map((r) => (Math.abs(r.played - r.target) <= 2 ? 1 : 0));
    return [day, lastStage, pctN(dirRight), pctN(within2)];
  });
  printTable('Stage by day', ['day', 'last stage', 'direction-right', 'within 2 semitones'], rowsOut);
}

// ================= 6. Session shape =================
function section6() {
  console.log('\n=== 6. Session shape ===');
  const rows = db.prepare('SELECT started_at, ended_at, questions FROM sessions WHERE started_at >= ? ORDER BY started_at ASC').all(cutoff);
  const perDay = groupBy(rows, (r) => localDay(r.started_at));
  const days = [...perDay.keys()].sort();
  const rowsOut = days.map((day) => {
    const list = perDay.get(day);
    const mins = list.filter((r) => r.ended_at).map((r) => (r.ended_at - r.started_at) / 60000);
    const totalMin = mins.reduce((a, b) => a + b, 0);
    return [day, list.length, list.reduce((a, r) => a + (r.questions || 0), 0), num(totalMin, 1), mins.length ? num(Math.max(...mins), 1) : '--'];
  });
  printTable('Sessions by day', ['day', 'sessions', 'questions', 'total min', 'longest min'], rowsOut);

  // Sittings: sessions merged within CARRY_MS of each other (see buildSittings above).
  const sittingsInWindow = sittings.filter((s) => s.sessions[0].started_at >= cutoff);
  const byDaySittings = groupBy(sittingsInWindow, (s) => localDay(s.sessions[0].started_at));
  const sDays = [...byDaySittings.keys()].sort();
  const sittingRowsOut = sDays.map((day) => {
    const list = byDaySittings.get(day);
    const minutesPerSitting = list.map((s) => {
      const durs = s.sessions.filter((x) => x.ended_at).map((x) => (x.ended_at - x.started_at) / 60000);
      return durs.reduce((a, b) => a + b, 0);
    });
    const gaps = [];
    for (const s of list) {
      for (let i = 1; i < s.sessions.length; i += 1) {
        const prevEnd = s.sessions[i - 1].ended_at ?? s.sessions[i - 1].started_at;
        gaps.push((s.sessions[i].started_at - prevEnd) / 60000);
      }
    }
    return [day, list.length, num(median(minutesPerSitting), 1), gaps.length ? num(median(gaps), 1) : '--'];
  });
  const sittingCols = ['day', 'sittings', 'median min/sitting', 'median gap min (bursts)'];
  printTable('Sittings by day (sessions merged within 30 min of the previous one\'s end)', sittingCols, sittingRowsOut);
}

// ================= 7. Compound asks =================
function section7() {
  console.log('\n=== 7. Compound asks (pitch class vs. octave) ===');
  if (!hasColumn('attempts', 'height_err')) {
    console.log('(height_err column not present in this database yet)');
    return;
  }
  const rows = db.prepare('SELECT ts, correct, height_err FROM attempts WHERE height_err IS NOT NULL AND ts >= ? ORDER BY ts ASC').all(cutoff);
  const perDay = groupBy(rows, (r) => localDay(r.ts));
  const days = [...perDay.keys()].sort();
  const rowsOut = days.map((day) => {
    const list = perDay.get(day);
    const pitchClassRight = list.map((r) => ((r.correct === 1 || r.height_err === 1) ? 1 : 0));
    const octaveRight = list.map((r) => (r.correct === 1 ? 1 : 0));
    return [day, list.length, pctN(pitchClassRight), pctN(octaveRight)];
  });
  printTable('Compound asks by day', ['day', 'n', 'pitch class right', 'octave right'], rowsOut);
}

// ================= 8. Rounds =================
function section8() {
  console.log('\n=== 8. Rounds ===');
  const row = hasTable('kv') ? db.prepare("SELECT value FROM kv WHERE key = 'rounds'").get() : undefined;
  if (!row) {
    console.log('(no rounds data yet -- kv "rounds" key not present)');
    return;
  }
  let rounds;
  try {
    rounds = JSON.parse(row.value);
  } catch {
    rounds = null;
  }
  if (!Array.isArray(rounds)) {
    console.log('(rounds kv value unreadable)');
    return;
  }

  const inWindow = rounds.filter((r) => r.ts >= cutoff);
  const byDay = groupBy(inWindow, (r) => localDay(r.ts));
  const dims = [...new Set(inWindow.map((r) => r.dim))].sort();
  const days = [...byDay.keys()].sort();
  const header = ['day', 'runs', ...dims.flatMap((d) => [`${d} runs`, `${d} mean top`])];
  const rowsOut = days.map((day) => {
    const list = byDay.get(day);
    const cells = [day, list.length];
    for (const d of dims) {
      const dimRows = list.filter((r) => r.dim === d);
      cells.push(dimRows.length, dimRows.length ? num(mean(dimRows.map((r) => r.top)), 1) : '--');
    }
    return cells;
  });
  printTable('Rounds by day', header, rowsOut);
}

// ================= 9. Dyads / chords =================
function section9() {
  console.log('\n=== 9. Dyads / chords ===');
  if (!hasColumn('attempts', 'voice')) {
    console.log('(voice column not present in this database yet)');
    return;
  }
  const kinds = ['dyad', 'chord', 'dyad discrimination', 'dyad remediation'];
  const rows = db.prepare(`
    SELECT ts, voice, correct, ${col('attempts', 'credit')} FROM attempts
    WHERE kind IN (${kinds.map(() => '?').join(',')}) AND graded = 1 AND ts >= ? ORDER BY ts ASC`).all(...kinds, cutoff);
  const perDay = groupBy(rows, (r) => localDay(r.ts));
  const voices = [...new Set(rows.map((r) => r.voice))].filter((v) => v !== null && v !== undefined).sort((a, b) => a - b);
  const days = [...perDay.keys()].sort();
  const header = ['day', ...voices.map((v) => `voice ${v}`)];
  const rowsOut = days.map((day) => {
    const list = perDay.get(day);
    return [day, ...voices.map((v) => pctN(list.filter((r) => r.voice === v).map(effCorrect)))];
  });
  printTable('Dyad/chord accuracy by voice, by day (voice 0 = bass/free; higher = tones above it)', header, rowsOut);
  console.log('  (LEGACY rows above -- through 2026-09-20 the bottom note was NAMED and free: 282/282. Read the table below instead.)');

  // THE DEPARTURE DYADS (2026-09-20): both notes measured from the anchor
  // being left, the common tone required. Per RETRIEVAL, the unison excluded
  // -- it is the row that made the legacy figure read 90% when the interval
  // actually asked for was 75%.
  if (hasColumn('attempts', 'regime')) {
    const reg = db.prepare(`
      SELECT ts, kind, regime, contains_anchor, correct FROM attempts
      WHERE regime IS NOT NULL AND graded = 1 AND ts >= ? ORDER BY ts ASC`).all(cutoff);
    if (reg.length) {
      const byDay = groupBy(reg, (r) => localDay(r.ts));
      const out = [...byDay.keys()].sort().map((day) => {
        const l = byDay.get(day);
        const retrievals = l.filter((r) => !r.contains_anchor && (r.kind === 'dyad' || r.kind === 'dyad discrimination'));
        const dep = retrievals.filter((r) => r.regime === 'departure');
        const two = retrievals.filter((r) => r.regime === 'twohand');
        const unison = l.filter((r) => r.contains_anchor);
        const placing = l.filter((r) => r.regime === 'placing' && !r.contains_anchor);
        return [day, pctN(dep.map((r) => r.correct)), pctN(two.map((r) => r.correct)), pctN(unison.map((r) => r.correct)), pctN(placing.map((r) => r.correct))];
      });
      printTable('Departure dyads, per retrieval, by day', ['day', 'departure (rungs 1-2)', 'two-hand (rung 3)', 'common tone struck', 'placing'], out);
    }
  }
  if (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sonorities'").get()) {
    const son = db.prepare('SELECT ts, regime, harmonic_ok, charged FROM sonorities WHERE ts >= ? AND regime <> ? ORDER BY ts').all(cutoff, 'passage');
    if (son.length) {
      const byDay = groupBy(son, (r) => localDay(r.ts));
      const out = [...byDay.keys()].sort().map((day) => {
        const l = byDay.get(day);
        const n = (c) => l.filter((r) => r.charged === c).length;
        return [day, String(l.length), pctN(l.map((r) => r.harmonic_ok)), String(n('melodic')), String(n('harmonic')), String(n('progression')), String(n('unison'))];
      });
      printTable('Sonorities (the pair he played), by day', ['day', 'n', 'span heard', 'charged melodic', 'harmonic', 'progression', 'common tone missing'], out);
    }
  }

  // Passage voices: duo/chorale/poly passages (>1 distinct voice within the
  // question) -- shows the high-voice bias (top voice right, bass never
  // played) that a single melody-only accuracy figure hides.
  const passageKinds = ['passage', 'retry', 'variant'];
  const prows = db.prepare(`
    SELECT session_id, question, ts, voice, correct, velocity FROM attempts
    WHERE kind IN (${passageKinds.map(() => '?').join(',')}) AND phrase_id IS NOT NULL AND voice IS NOT NULL
      AND graded = 1 AND ts >= ? ORDER BY ts ASC`).all(...passageKinds, cutoff);

  const byQuestion = groupBy(prows, (r) => `${r.session_id}|${r.question}`);
  const polyRows = [];
  for (const list of byQuestion.values()) {
    if (new Set(list.map((r) => r.voice)).size > 1) polyRows.push(...list);
  }

  if (!polyRows.length) {
    console.log('\n(no duo/chorale/poly passage voice data yet)');
    return;
  }

  const perDayPoly = groupBy(polyRows, (r) => localDay(r.ts));
  const voicesPoly = [...new Set(polyRows.map((r) => r.voice))].sort((a, b) => a - b);
  const daysPoly = [...perDayPoly.keys()].sort();

  const accHeader = ['day', ...voicesPoly.map((v) => `voice ${v} acc`)];
  const accRowsOut = daysPoly.map((day) => {
    const list = perDayPoly.get(day);
    return [day, ...voicesPoly.map((v) => pctN(list.filter((r) => r.voice === v).map((r) => r.correct)))];
  });
  printTable('Passage voices (duo/chorale/poly) accuracy by voice, by day (voice 0 = bass)', accHeader, accRowsOut);

  const neverHeader = ['day', ...voicesPoly.map((v) => `voice ${v} never-played`)];
  const neverRowsOut = daysPoly.map((day) => {
    const list = perDayPoly.get(day);
    return [day, ...voicesPoly.map((v) => {
      const sub = list.filter((r) => r.voice === v);
      return pctN(sub.map((r) => (r.velocity === 0 ? 1 : 0)));
    })];
  });
  printTable('Passage voices (duo/chorale/poly) never-played rate by voice, by day', neverHeader, neverRowsOut);
}

// ================= 10. Context rungs =================
// EACH INTERVAL CLIMBS ITS OWN LADDER OF CONTEXT RUNGS (2026-12-04,
// src/contextrungs.js). Read straight from the records the drill keeps (kv
// `melodicRungs`, `dyadSpanRungs`; melodic rung 1 is the engine's own interval
// record, kv `engine`), so this is the WHOLE history, not the --days window,
// and acc/reflex are the drill's EWMAs (alpha 0.3: the last few answers
// weigh most). n / right / quick are counts (right AND quick for quick);
// secure = n >= 3, acc >= 0.9, reflex >= 0.8. Melodic rung 1 has no counts.
// DROPPED (2026-12-12, src/contextrungs.js DROP): on the row of the rung a
// context dropped FROM, "-> <rung> (s/3)" while dropped (s = the right-and-
// quick run it re-climbs on), "back (n/2)" in the answers after it came back
// up (the trigger re-arms at 2). Each book's kv keeps them under `drops`.
function kvLoad(key) {
  const row = db.prepare('SELECT value FROM kv WHERE key = ?').get(key);
  if (!row) return null;
  try { return JSON.parse(row.value); } catch { return null; }
}
function dropCell(drops, key, rung, alone = null) { // alone: the book's rung that means the plain question
  const d = drops?.[key];
  if (!d || String(d.from) !== String(rung)) return '';
  if (d.back !== undefined) return `back (${d.back}/2)`;
  return `-> ${alone !== null && String(d.at) === String(alone) ? 'alone' : `rung ${d.at}`} (${d.streak}/3)`;
}
function section10() {
  console.log('\n=== 10. Context rungs (each interval at its own rung; whole history) ===');
  const cells = (r) => (r ? [r.n, r.right ?? '--', r.quick ?? '--', num(r.acc), num(r.reflex ?? null), recordSecure(r) ? 'yes' : ''] : null);
  const head = ['n', 'right', 'quick', 'acc', 'reflex', 'secure'];
  const mel = kvLoad('melodicRungs') || {};
  const eng = kvLoad('engine')?.intervals || {};
  const keys = new Set();
  for (const r of ['2', '3']) for (const k of Object.keys(mel[r] || {})) keys.add(k);
  const melRows = [];
  for (const k of [...keys].sort((a, b) => Number(a) - Number(b))) {
    const rows = [['1', eng[k] ? { ...eng[k], right: undefined, quick: undefined } : null], ['2', mel[2]?.[k]], ['3', mel[3]?.[k]]];
    for (const [rung, rec] of rows) if (rec) melRows.push([k, rung, ...cells(rec), dropCell(mel.drops, k, rung, 1)]);
  }
  printTable('Melodic chains: per signed interval, per rung (1 = the plain question; 2 / 3 = the last note of a two / three-note line)', ['interval', 'rung', ...head, 'dropped'], melRows);
  const dy = kvLoad('dyadSpanRungs') || {};
  const NAMES = ['', 'm2', 'M2', 'm3', 'M3', 'P4', 'tritone', 'P5', 'm6', 'M6', 'm7', 'M7', 'octave'];
  const dyRows = [];
  for (let w = 1; w <= 12; w += 1) {
    let working = 1;
    while (working <= 3 && recordSecure(dy[working]?.[w])) working += 1;
    const dd = dy.drops?.[w];
    if (dd && dd.back === undefined) working = Math.min(working, Number(dd.at));
    for (const rung of ['1', '2', '3']) {
      const rec = dy[rung]?.[w];
      if (rec) dyRows.push([NAMES[w], rung, ...cells(rec), rung === '1' ? (working > 3 ? 'all secure' : `rung ${working}`) : '', dropCell(dy.drops, String(w), rung)]);
    }
  }
  printTable('Two-note chords: per span, per rung (1 = on the note you are on, 2 = away from it, 3 = each hand from its own note)', ['span', 'rung', ...head, 'working', 'dropped'], dyRows);
  // AFTER A TWO-NOTE CHORD (2026-12-07, kv `afterDyad`, one rung "after"):
  // the first single note after a dyad or chord question -- a plain
  // interval's, or a line's first. "alone" = secure as the plain question
  // (the engine's record): only those are drawn there by choice.
  const adAll = kvLoad('afterDyad') || {};
  const ad = adAll.after || {};
  const adRows = Object.keys(ad).sort((a, b) => Number(a) - Number(b))
    .map((k) => [k, recordSecure(eng[k]) ? 'yes' : '', ...cells(ad[k]), dropCell(adAll.drops, k, 'after', 'alone')]);
  printTable('After a two-note chord: the next single note or a line\'s first, per signed interval', ['interval', 'alone', ...head, 'dropped'], adRows);
}

console.log('piano-by-ear progress report');
console.log(`db: ${dbPath}`);
console.log(`window: last ${args.days} day(s), local calendar days`);
section0();
section1();
section2();
section3();
section4();
sectionResponseLag();
section5();
section6();
section7();
section8();
section9();
section10();
db.close();

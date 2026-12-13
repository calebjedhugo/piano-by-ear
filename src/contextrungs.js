// CONTEXT RUNGS (Caleb, 2026-12-04): each interval climbs its own ladder of
// context rungs, and is asked less once it is secure at one.
//
// An interval that is secure on its own (engine.js isSecure: right and quick)
// is not yet secure everywhere it occurs. Inside a line it comes after other
// notes; inside a two-note chord it comes with another note, away from the
// note under the hand, or from two hands at once. Each of those is a rung,
// and each (interval, rung) pair has a record of its own -- the engine's
// record shape and the engine's test (engine.js newRecord / scoreRecord /
// recordSecure), so "secure" means one thing everywhere in the drill.
//
// Three books use it, one kv each (shape `{ "<rung>": { "<key>": record } }`):
//   melodicRungs   rungs 2 and 3 of a melodic interval: the last interval of
//                  a two- or three-note line (drill.js CHAIN). Rung 1 is the
//                  plain question and its record is the engine's own.
//                  Keys are signed ("+5", "-12").
//   dyadSpanRungs  rungs 1-3 of a two-note chord's simple span 1..12: on the
//                  note you are on, away from it, each hand from its own
//                  note (drill.js DYAD_SPAN_RUNGS). Keys are the span ("3").
//   afterDyad      one rung, "after": the first single note after a dyad or
//                  chord question -- a plain interval's, or a line's first
//                  (drill.js AFTER_DYAD_KINDS, 2026-12-07). Keys are signed.
// A record also counts `right` and `quick` answers, for the progress read
// (scripts/progress.mjs); the test never reads them.
//
// Each book also keeps its DROPS (below) under `state.drops`, a key that is
// never a rung: code that walks a book's rungs reads them by name.
//
// NEITHER BOOK MOVES ANY LADDER. The melodic tiers, the harmonic engine and
// the chord ladder read none of this; the books only decide what is ASKED.
import { newRecord, scoreRecord, recordSecure } from './engine.js';

// UPKEEP: once an interval is secure at a rung it is still asked there, at
// this weight against an unsecured one -- about a tenth as often, never zero.
// A secure record that is never asked again can never be found to have slipped.
export const RUNG_UPKEEP = 0.1;

// DROP A RUNG (2026-12-12, Caleb: "If I miss a note repeatedly, yes it
// should drop back a rung"). A context's WORKING rung was chosen from the
// rung below being secure, and failing the working rung moved nothing, so a
// context could sit there indefinitely while he missed it: +13 as a line's
// third note 11 times at 0.25, m3 dyads away from the anchor 158 times at
// 36%, +8 after a two-note chord 22 times at 27%.
//   TRIGGER  the record AT the working rung W has acc below DROP.acc after
//            at least DROP.n answers -> the context is asked at W-1 (the
//            caller says what W-1 is; for a line's rung 2 and the note after
//            a two-note chord it is the plain question, ALONE). acc is the
//            engine's EWMA (0.3), so from a clean record two misses in a row
//            are enough.
//   RE-CLIMB DROP.reclimb CONSECUTIVE right-and-quick answers at W-1 made
//            after the drop (a miss restarts the count; no old record counts)
//            -> back to W.
//   RE-ARM   back at W, the trigger waits for DROP.rearm new answers there,
//            so a return always gets that many tries (with a low old record
//            he must get both right to stay).
// State, per book: `state.drops["<key>"]` = { from, at, streak, ts } while
// dropped; { from, back } once it came back up (back = answers at `from`
// since; the entry is removed once the trigger is armed again). Nothing here
// moves a ladder, the secure test or the upkeep.
export const DROP = { acc: 0.5, n: 3, rearm: 2, reclimb: 3 };

export class RungBook {
  /** @param {{load: () => any, save: (v: any) => void}} store a Db.kv adapter */
  constructor(store) {
    this.store = store;
    this.state = store.load() || {};
  }

  /** The record of `key` at `rung`, or null if never asked there. */
  get(rung, key) {
    return this.state[rung]?.[key] ?? null;
  }

  /** Secure at this rung on its own record (engine.js recordSecure). */
  secure(rung, key) {
    return recordSecure(this.get(rung, key));
  }

  /**
   * One answer at a rung. Returns the record and whether this answer made it
   * secure or took that away (the caller logs it). `save` false = a replay
   * that saves once at the end (seed).
   */
  score(rung, key, right, quick, ts = Date.now(), { save = true } = {}) {
    const book = this.state[rung] || (this.state[rung] = {});
    const rec = book[key] || (book[key] = newRecord());
    const was = recordSecure(rec);
    scoreRecord(rec, right, quick, ts);
    rec.right = (rec.right || 0) + (right ? 1 : 0);
    rec.quick = (rec.quick || 0) + (right && quick ? 1 : 0);
    // A drop's bookkeeping only for live answers, never a replay of history.
    const climbed = save ? this.climb(key, rung, right, quick, { save: false }) : null;
    if (save) this.store.save(this.state);
    const is = recordSecure(rec);
    return { rec, became: !was && is, lost: was && !is, climbed };
  }

  /** The active drop of `key` ({ from, at, streak, ts }), or null. */
  dropped(key) {
    const d = this.state.drops?.[key];
    return d && d.back === undefined ? d : null;
  }

  /** The rung `key` is dropped to (as stored), or null. */
  droppedTo(key) {
    return this.dropped(key)?.at ?? null;
  }

  /** Is `key` dropped to this rung (rungs compare as strings: kv keys are)? */
  isDroppedTo(key, rung) {
    const d = this.dropped(key);
    return Boolean(d) && String(d.at) === String(rung);
  }

  /**
   * Does `key`, working at rung `w`, meet the trigger (DROP) now? The caller
   * passes its working rung and asks only where there is a rung below it.
   * While dropped, only at the rung it was dropped to (the context works
   * there now: one that keeps missing there drops again); never in the
   * DROP.rearm answers after coming back up to `w`.
   */
  shouldDrop(key, w) {
    const d = this.state.drops?.[key];
    if (d && d.back === undefined && String(d.at) !== String(w)) return false;
    if (d && String(d.from) === String(w) && d.back < DROP.rearm) return false;
    const rec = this.get(w, key);
    return Boolean(rec) && rec.n >= DROP.n && rec.acc < DROP.acc;
  }

  /** Drop `key` from rung `from` to rung `at` (DROP). Returns the record at `from`, for the log. */
  drop(key, from, at, ts = Date.now(), { save = true } = {}) {
    const drops = this.state.drops || (this.state.drops = {});
    drops[key] = { from, at, streak: 0, ts };
    if (save) this.store.save(this.state);
    return this.get(from, key);
  }

  /**
   * One live answer by `key` at `rung`: while dropped there, the re-climb
   * count (right AND quick in a row, DROP.reclimb -> back up); once back up,
   * the answers at the rung it came back to (DROP.rearm). Returns the rung it
   * came back up to when this answer did that, else null. Also called for
   * answers that have no record in this book (the plain question, "alone").
   */
  climb(key, rung, right, quick, { save = true } = {}) {
    const d = this.state.drops?.[key];
    if (!d) return null;
    let climbed = null;
    if (d.back === undefined) {
      if (String(d.at) !== String(rung)) return null;
      d.streak = right && quick ? d.streak + 1 : 0;
      if (d.streak >= DROP.reclimb) {
        this.state.drops[key] = { from: d.from, back: 0 };
        climbed = d.from;
      }
    } else {
      if (String(d.from) !== String(rung)) return null;
      d.back += 1;
      if (d.back >= DROP.rearm) delete this.state.drops[key];
    }
    if (save) this.store.save(this.state);
    return climbed;
  }

  /** Replay history oldest first (`rows`: { rung, key, right, quick, ts }), one save. Returns how many were scored. */
  replay(rows) {
    for (const r of rows) this.score(r.rung, r.key, r.right, r.quick, r.ts ?? Date.now(), { save: false });
    this.store.save(this.state);
    return rows.length;
  }
}

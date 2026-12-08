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
// NEITHER BOOK MOVES ANY LADDER. The melodic tiers, the harmonic engine and
// the chord ladder read none of this; the books only decide what is ASKED.
import { newRecord, scoreRecord, recordSecure } from './engine.js';

// UPKEEP: once an interval is secure at a rung it is still asked there, at
// this weight against an unsecured one -- about a tenth as often, never zero.
// A secure record that is never asked again can never be found to have slipped.
export const RUNG_UPKEEP = 0.1;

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
    if (save) this.store.save(this.state);
    const is = recordSecure(rec);
    return { rec, became: !was && is, lost: was && !is };
  }

  /** Replay history oldest first (`rows`: { rung, key, right, quick, ts }), one save. Returns how many were scored. */
  replay(rows) {
    for (const r of rows) this.score(r.rung, r.key, r.right, r.quick, r.ts ?? Date.now(), { save: false });
    this.store.save(this.state);
    return rows.length;
  }
}

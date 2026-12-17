// The drill state machine. Everything is decided from the keyboard and from
// history; there are no settings.
//
//   IDLE      no metronome. The first note played (velocity >= 20) becomes
//             the anchor and starts a session. TEMPO IS PER QUESTION and
//             belongs to the excerpt, never to how well you played (see
//             src/tempo.js); history only sets a floor under the fastest note.
//   QUESTION  metronome throughout. A question is a CALL (notes the app
//             plays) and your RESPONSE: the same notes, same rhythm. THE
//             RESPONSE STARTS WHEN YOU START PLAYING. You may follow the
//             call one beat behind, like a canon, or wait as many clicks as
//             you like; your first note snaps to the nearest click (keeping
//             the phrase's own beat fraction) and the rest of the phrase is
//             expected relative to it. The note placed on your anchor is
//             free (you already know it); in a melody you may skip it and
//             begin with the second note.
//
// THE ONE RULE ABOVE ALL OTHERS: NO NOTE IS PLAYED THAT YOU ARE NOT BEING
// ASKED TO PLAY BACK. There are no listen-only passages, no cues, no chimes
// and no error sounds anywhere in this program. Everything the player needs
// to know arrives in the content itself: the key arrives as an arpeggio he
// plays, a miss arrives as the same phrase asked again, the round arrives as
// a caller that stops waiting. The only sounds are the metronome (a
// woodblock, never a pitch), the call, and the piano under your own keys. A
// note marked `free` is still a note you are asked to play -- free means it
// is not held against you, not that it is decoration.
//
// THE KEY IS A BLOCK (src/keyblock.js). Every BLOCK_QUESTIONS questions the
// drill takes the note you are on as a new tonic and asks for a tonal set
// from that note IN A RANDOM ORDER -- triad, seventh, pentatonic, first five
// degrees, ninth, whichever the open tiers allow. The pitches name the key;
// the scrambling is what makes it a question rather than a preamble. Holding
// the key is the rest of it: passages
// are transposed INTO it, interval chains lean diatonic in it, plain targets
// lean diatonic. The old emergent centre named a new key nearly every
// question; a half-established frame is worse than none for a scale-step
// encoder, and the phrase errors were exactly that (a whole step played as a
// half step at the second note, with no key yet to place it in).
//
// KINDS OF QUESTION
//   prime:     the key, arriving ONE NOTE AT A TIME in the drill's own form.
//              A block opens on the note under your hand -- that note is the
//              tonic -- and then walks a tonal set through two to four
//              ordinary call-and-response questions until the key is simply
//              there. Every step is at your level: the target is picked so
//              the interval from where your hand actually IS is one the
//              ladder has opened, plus steps and half steps, which are always
//              allowed. The sets are ordered by how hard they are to WALK,
//              which is not how hard they are to name: stepwise degrees come
//              first and the triad comes later, so a beginner gets do-re-mi
//              and nothing else.
//   interval:  call = the target on the downbeat (the anchor is the note you
//              just played; it stays in the question, silent, a beat before).
//              THE ANCHOR IS NEVER SOUNDED FIRST, at any stage or tier. A
//              beginner who wants to hear it plays it himself -- it is under
//              his hand and free in the question -- so the scaffold is
//              self-served and fades on its own (2026-09-21).
//              ONLY WHAT IS NOT YET SECURE (2026-10-23): open simple widths
//              and open compounds whose own record is not right-and-quick
//              (engine.js isSecure). A compound is a skill of its own now,
//              with its own ladder (COMPOUND_WIDTHS), never credited to the
//              simple interval; an answer an octave off is simply wrong.
//   interval chain: (2026-12-04, in the gesture's old slot) a line of two or
//              three notes from the silent anchor, every interval in it
//              already secure alone; the LAST interval is scored at its
//              context rung (2 or 3) on a record of its own, never the tier
//              ladder (CHAIN). Old 'gesture' rows -- the target, then a
//              diatonic step -- are its history: rung 2's seed.
//   discrimination / exposure / dyad discrimination: HISTORY. The confusion
//              device (a confused pair interleaved among plain questions,
//              and a both-of-them call) was retired 2026-12-07 (engine.js);
//              its rows stay readable, nothing serves them.
//   dyad/chord: (polyphony level >= 1) the anchor as a fixed bass with one or
//              more notes above it, all together; each voice scored on its own.
//              The top voice is heard for free (Fujioka 2005); the inner ones
//              are the target. Chords only as far as CHORD_LADDER has opened
//              them (2026-10-27: none, triads, then seventh chords).
//   passage:   a real phrase in the block key, in its own meter with its
//              pickup ('mono' one voice; 'duo', 'trio', 'chorale', 'poly' more).
//   window:    after EVERY passage the pulse DROPS for two seconds (or two
//              beats, whichever is longer). Whatever you play in that silence
//              is your answer to "which note did you miss?"; playing nothing
//              says "that was clean". It follows the passages you nailed too,
//              so its arrival is never the verdict. The metronome stopping is
//              the only signal in this program that costs no note.
//   correction: the notes you never reached, served as a call at the
//              passage's own tempo, for you to play back -- minus any you
//              named in the window and any you caught in flight. Cascade
//              notes included: a note played in the right interval from a
//              pitch you had already lost is still a place you never got to.
//   rework:    past three missed notes on a first asking, in place of the
//              correction and the retry: each interval you missed (up to
//              three), asked on its own three times -- as it was in the
//              passage, then from two other pitch classes -- graded as plain
//              single intervals (REWORK, 2026-10-24).
//   retry:     a failed passage comes straight back, SAME key and register
//              (constant practice until correct: Lai et al. 2000), up to
//              RETRY_MAX_TRIES while the rungs beneath exact pitch improve;
//              nailing it is the reward, stalling rests it (retryVerdict).
//              The retry is the whole of the feedback: the call you just
//              missed, sounded again, with the chance to use it.
//   variant:   a passage you nailed comes back a few questions later in the
//              block's new key, or the other mode, or a step away (variable
//              practice after constant; practice, not the retention test).
//   round:     EARNED ONCE, NEVER TAKEN AWAY, and from then on it IS the
//              plain interval question: a canon of six calls, each sounding
//              on the beat its previous answer is due, so you listen while
//              you play. Six right and on the beat is a win; the first miss
//              loses it. Either way your last note sounds alone, and you stop.
//              Graded exactly like a plain interval (see ROUND).
//   echo:      (lowest stage) the drill goes quiet; you make up two or three
//              notes; it asks for them straight back. The game is taught by
//              imitating you first, and your own figure is the call. It is
//              the ONE question where the drill has played nothing, so
//              silence means "still thinking", not "gone away": the silence
//              timeout moves on to the next question instead of ending the
//              session.
//
// GRADING: ONE pass, by ONSET GROUP. Notes that sound together form a group;
// each note you play is matched by pitch to a pending note of the current
// group (any order within a chord), judged on timing against the constant
// grid and on how long you hold it. A wrong note consumes the nearest
// pending note of the group. Starting the next group abandons what was left
// of this one.
// ONE RE-ATTACK PER NOTE: if you miss a note and go back for it before the
// next one is due, that catch is recorded (`self_corrected`) and counts
// toward rungScore -- it is not a second chance at the note, which stays a
// miss, and a passage still passes or fails on exact pitch, first try. Until
// 2026-09-11 that press was thrown away unread, so the drill could not tell
// a player who hears his own mistakes from one who never notices. You get
// exactly one: the next press closes the window whatever it is, because
// hunting through four pitches is searching, not catching.
// Each note carries up to two skills: the melodic interval from
// the previous note in its voice (melodic engine) and the interval above its
// chord's bass (harmonic engine). PITCH AND TIME ARE SEPARATE VERDICTS: a
// passage passes on exact pitch alone (retry, length, streak, promotion all
// read pitch); timing and holds are recorded and reported beside it, never
// gating it (separable systems: Pfordresher 2003; Brown & Penhune 2018).
// THE STAGE (src/stage.js) says what a note is credited on -- direction,
// within two semitones, or the note itself -- derived from history; the
// attempts table keeps both the exact verdict and the credit.
// A BEAT OF SILENCE MEANS YOU ARE DONE: after the last note the next
// question comes on the following click; before the last note, whatever is
// left is missed and the next question comes anyway. Silence for
// TIMEOUT (ten seconds at the top stage, longer below) ends the session; a
// session started within CARRY_MS of the last one resumes it (same warm-up,
// same loops: bursts are one sitting; the key is not carried -- a resumed
// sitting opens a fresh block on the note you have just sat down on,
// because the prime is a call and a call starts under your hand).
//
// The ONLY sounds are the metronome, the call (the system's turn) and the
// piano under your keys (the controller has no sound of its own). See the
// rule at the top: nothing else sounds, ever.

import { COMPOUND_WIDTHS, DIATONIC_TIERS, TIER_WIDTHS, WARMUP_QUESTIONS, simpleOf } from './engine.js';
import { RUNG_UPKEEP, RungBook } from './contextrungs.js';
import { MAX_CALL_S, callSeconds, capHolds, floorFromHistory, passageTempo, remeterNotes, remeterPlan, toleranceMsFor } from './tempo.js';
import { summarizeRungs, describeRungs, rungScore } from './rungs.js';
import { BLOCK_QUESTIONS, NAMES, chooseKey, chordFor, keyName, nearestPc, primeSet, diatonicIn, diatonicStep, modeSwap } from './keyblock.js';
import { Stage } from './stage.js';

const MIN_VELOCITY = 20; // key brushes are echoed but never graded
const SCHEDULE_AHEAD_S = 0.15;
const TICK_MS = 25;
// Articulation between consecutive call onsets: at least this long, or this
// fraction of the gap between them.
const CALL_GAP_MIN_S = 0.03;
const CALL_GAP_FRAC = 0.12;
// PASSAGE SHARE FOLLOWS MASTERY (2026-10-27, `CADENCE`, `passageCadence`,
// `elements`). A first-asked passage is due once N ELEMENT QUESTIONS have
// been asked since the last one, N = clamp(round(4 - 3f), 1, 4), f = the
// share of the 24 signed simple melodic intervals (+-1..+-12) the engine
// calls SECURE (isSecure: right and quick on its own record), open or not.
// Recomputed whenever it is read: mastery moves, so does the cadence.
// IT REPLACES "streak >= 3 or 6 clean notes, < 3 in a row". A clean passage
// is itself 6+ clean notes, so passages EARNED PASSAGES: the better the
// lines went, the more lines he got, whatever the elements underneath were
// doing. Profile C3-G3-E4-B4 since 2026-10-24 21:56 (answering by reflex):
// session time passages 20.0%, key setup (primes) 15.6%, variants 10.7%,
// retries 5.9% -- 36.6% on phrases and their follow-ups -- against single
// intervals + remediation + rework 15.6% and dyads/chords/discrimination
// ~18%. The September CONTEXT GAP has closed (2026-09-12: every interval
// 20-37 points worse in a phrase than cold); in context vs cold now: steps
// 84 vs 90, thirds 76 vs 76, 4th-5th 59 vs 65, 6th-octave 57 vs 43. So
// passages stay, at a share that grows with mastery. Caleb: "Shouldn't we
// be focusing on the elements before putting things in context?" and
// earlier "at these beginner stages, the passages have diminishing returns
// ... the corpus overtakes the drills once the rudiments are learned.
// Amount should be dynamic." A beginner with only the steps secure still
// gets N = 4; 6 of 24 secure (his 10-27 copy) is N = 3.
// ELEMENT QUESTIONS are graded isolated asks of one interval or one
// two/three-note sonority: 'interval', 'round' (each call: it IS the plain
// interval slot once rounds are earned, graded like one), 'discrimination'
// (a plain interval from the pair focus, scope 'interval' -- an element by
// every measure), 'remediation', 'rework', 'dyad' (the two-hand rung too),
// 'dyad discrimination', 'chord'. NOT 'interval chain' (nor the 'gesture' it
// replaced): intervals inside a line, scored at PASSAGE scope -- context in miniature, which is the
// thing being rationed. Not exposure, primes, navigation (re-anchor, place
// hand), placings, windows, corrections, recovery walks (and their 'dyad
// retry'/'dyad transfer'), retries, variants or echoes.
// The count restarts when a first asking is CHOSEN (so a passage dropped at
// its placing still used the slot) and N >= 1, so two first askings are
// never back to back; a passage's own retries, windows, corrections and
// variants follow it exactly as before and count as neither. Carried across
// bursts in kv `carry` (`elements`; an older carry has none: 0). Only the
// earning rule changed: still `top` (the exact stage) and phrases loaded.
// WATCH, declared in advance: re-measure the in-context vs cold gap after a
// week; if it reopens, the floor (N = 4) is too low a passage share.
const CADENCE = { most: 4, fewest: 1, intervals: 24 };
const ELEMENT_KINDS = new Set(['interval', 'round', 'discrimination', 'remediation', 'rework', 'dyad', 'dyad discrimination', 'chord']);
// The corrective loop (see retryVerdict): a failed passage comes straight back,
// this many attempts in all, and rests this long once it proves too hard.
const RETRY_MAX_TRIES = 3;
const TOO_HARD_REST_MS = 2 * 24 * 60 * 60 * 1000;
const REMEDIATE_MAX_PER_PASSAGE = 2;
const DEBOUNCE_S = 0.06;
const QUIET_BEATS_BEFORE_NEXT = 1; // the next call starts on the first click after this much silence
// Note duration: a held note should last about its written value. Cutting
// it below half, or holding it past 1.5x plus a pad, is a defect. A note
// still held when the question finalizes is never penalized (holding the
// last note is natural).
const DUR_SHORT_FRAC = 0.5;
const DUR_LONG_FRAC = 1.5;
const DUR_LONG_PAD_S = 0.15;
const FLUENT_NORM_MS = 120; // mastery: onset error <= 12% of a beat (ms at 60 bpm)
const CALL_MAX_S = 2; // the longest a call note sounds; a hold is never graded against more
// PASSAGE LENGTH FOLLOWS THE OVERALL SCORE (2026-10-23). A rolling window of
// the last LEN.window GRADED FIRST ATTEMPTS OF EVERY KIND -- intervals,
// passages, dyads, corrections, all of it -- persisted in kv `passageLen` as
// `recent`, so it carries across sittings. After each first-asked passage
// (never a retry or variant), once the window holds LEN.minWindow: overall >=
// LEN.up -> that kind +1 note, < LEN.down -> -1, otherwise hold; at most one
// change per kind per LEN.cooldown new graded attempts, so one bad minute
// cannot walk it down three notes. Bounds as before, [LEN.min, lengthCeiling],
// and heldShort still overrides. The aim is 80% overall; the 75-85% dead band
// keeps the length from twitching. CLEAN RUNS NO LONGER VOTE.
// WHY. The old rule -- grow after 2 clean in a row, shrink after 3 failures
// in a row -- settles where p^2 = (1-p)^3, a passage clean ~43% of the time,
// whatever the material. For Caleb that was 6.6 graded notes at 77% per note
// and 41% clean (596 mono first askings, 10-14..10-23): LENGTH -- memory --
// was setting the difficulty of the whole drill, and the length it chose was
// the one where he fails more than half his phrases. Now the single
// intervals stay hard by construction (engine.js nextTargetIndex `hard`: only
// what is not secure), and passage length is the one dial that holds the
// overall score in the 75-85% zone (Wilson et al. 2019, ~85% for learning).
// When he struggles the passages get shorter; the intervals do not get easier.
// Until 2026-10-23: grow a note after 2 clean passages in a row, shrink after
// 3 failures in a row, inside [min, ceiling] where the ceiling comes from the
// engines. The history of that rule follows.
// THE LENGTH CONTROLLER SETS A LENGTH, NOT A CEILING. It used to pass its
// value as `maxNotes` alone, so the bank returned ANY phrase at or under it
// and the diet was everything from two notes to the ceiling. Two things
// followed, and both were defects:
//
// (1) GROWTH WAS EARNED CHEAP AND SPENT DEAR. `grow` counts clean passages
//     without caring how long they were, so a run that included a clean
//     TWO-note passage raised the ceiling that admits NINE-note ones.
//     2026-09-18, 20:40-20:41: clean at 2, 7, 6, 7, 7 -> ceiling 7->8->9 ->
//     failed 8, 9, 9. Mono clean rate by length over 09-11..19: 2 notes 67%,
//     3 61%, 4 65%, 5 44%, 6 45%, 7 31%, 8 18%, 9 0% (n=9, and 0 for 9 is the
//     whole lifetime record at that length). Per-note accuracy is FLAT at
//     72-81% across all of it, so a long passage is not harder material, it
//     is only arithmetic: .75^9 is 7%.
//
// (2) IT COST HIM A POLYPHONY LEVEL. duo started at EIGHT notes and could not
//     fall below SIX, and his duo record at six-plus is 0 for 23 (at three
//     notes it is 63%, the same as his mono rate there). The twelve-passage
//     window that demoted him duo->mono on 2026-09-18 had all three of its
//     clean passages at 3, 4 and 5 notes and eight of its nine failures at
//     6, 7, 8 and 9. He was judged on material he has never once completed
//     and lost a level he was competent at.
//
// So: `band` is how far under the target the bank may go, and only a passage
// served INSIDE the band votes on growth or shrink -- a clean three-note
// passage says nothing about nine and no longer gets to say it. (Since
// 2026-10-23 no passage votes at all, so `band` only shapes the pick.) Starts and
// minimums are set where the data puts him rather than where the ladder
// wished he was (Wilson et al. 2019: aim near the rate at which he succeeds).
// UNITS: these are CORPUS notes -- `phrase.notes.length`, what `maxNotes`
// filters on. `passages.notes` in the DB is the GRADED count, which leaves out
// the free pivot, so it reads one LOWER (415 of 435 mono first askings, 78 of
// 87 duo). Read a length off the database and you must add one before putting
// it here. Getting this wrong once set duo to 3 when the poly corpus has
// nothing shorter than 4, and duo passages silently stopped being served at
// all. His clean rates in CORPUS notes: mono 4 61%, 5 65%, 6 44%, 7 45%,
// 8 31%, 9 18%, 10 0%; duo 4 63%, 5 36%, 6 19%, 7+ 0 for 23.
const LEN = {
  start: { mono: 5, duo: 4, trio: 4, chorale: 4, poly: 4 },
  min: { mono: 4, duo: 4, trio: 4, chorale: 4, poly: 4 },
  // THE LONGEST A SINGLE LINE GETS (2026-11-05, corpus notes, so 8 graded). The
  // tier ceiling is 15 with the ladder open, so only the corpus (12) stopped it.
  // Since 10-24 21:56: 7-8 graded 72% per note, 34% clean (n=73); 9 graded 46%,
  // 0 of 12. Past here it tests his memory, not his ear.
  monoMax: 9,
  band: 1, // a pick may be this many notes under the target
  window: 60, // graded first attempts of every kind in the overall window
  minWindow: 30, // no change on a thinner window
  up: 0.85, // overall at or above: the finished passage's kind grows a note
  down: 0.75, // overall below: it shrinks one
  cooldown: 20, // graded attempts between two changes of one kind
};
// How many recent graded passage notes the tempo ceiling looks at (src/tempo.js).
const FLOOR_WINDOW = 400;
// The pulse the anchor rings on before the first question sets its own tempo,
// and the calm pulse of every interval question (hearing, not speed).
const LEAD_IN_BPM = 72;
const INTERVAL_BPM = 72;
// THE INTERVAL PULSE QUICKENS ON A ROLL, BEFORE TWO VOICES (2026-11-09,
// Caleb). 72 is the floor: `run` answers in a row right AND started within
// WIDE.reflexBeats -> +`step` bpm, to `max`; each miss -> -`step`; right but
// slow only breaks the run. Counted on TEMPO_KINDS; every interval-paced
// question (primes too) is asked at it. Starts at 72 each sitting (a resumed
// burst keeps it, `carry.intervalBpm`); from polyphony level 1 it is
// INTERVAL_BPM again. The beat-measured rules scale with it on purpose --
// quick (2 beats) and the 4-beat session end tighten as it climbs.
// NOT the old ratchet (09-xx, removed): that one never came down and set the
// PASSAGE tempo, hiding the fast-note phrases. Here there are no passages, no
// two leaps in a row and both hands free: the only thing speed asks for is
// the reaction itself. Caleb: "If the user is doing well, then we want to
// increase their reaction time."
const INTERVAL_TEMPO = { min: INTERVAL_BPM, max: 140, step: 4, run: 5 };
const TEMPO_KINDS = new Set(['interval', 'discrimination', 'remediation', 'rework', 'gesture', 'interval chain', 'dyad', 'dyad discrimination', 'chord']);
// THE INTERVAL CHAIN (Caleb, 2026-12-04; `chainQuestion`, kv `melodicRungs`)
// takes the gesture's slot -- this often among plain interval questions, at
// the top stage only. The gesture (the drilled target, then a diatonic step,
// 11-xx..12-04; 'gesture' rows are history) came from Caleb: "play two or
// three notes in a row once in a while... make the whole thing a musical
// experience." The chain keeps that and makes it a measure: EACH INTERVAL
// CLIMBS ITS OWN LADDER OF CONTEXT RUNGS. Rung 1 is the plain question (its
// record is the engine's own, isSecure). Rung 2 is a two-note line from the
// silent anchor, rung 3 a three-note line. Every interval in a chain is
// already secure on its own, so the only new thing asked is the context.
// An interval is asked at its WORKING RUNG only -- the lowest it is not
// secure at -- never below (2026-12-04, Caleb: "if an interval slips, it
// should just drop a rung"). EVERY NOTE COUNTS, BY CONTEXT (2026-12-05,
// Caleb: "all notes should count against the tier/note combination"): the
// first and second notes of any line count at rung 2 ("in a line"), the
// third at rung 3 -- each only while every note before it was right. On
// 12-05 a line's FIRST note was 70-71% right at every size from 3 to 12
// semitones (n 184) though each was secure alone (>= 90%), while the second
// was 86% once the first was right: landing in a line, not continuing it,
// was the gap, and the last-note-only rule never saw it. It stays
// self-maintaining: a rung-3 line re-tests rung 2 through its first two
// notes, so a slip there drops the interval back with no upkeep. Secure at rung 3 (nothing left to climb) = asked at RUNG_UPKEEP,
// so it never vanishes. Never the tier ladder.
//   rate             the gesture's GESTURE_RATE, unchanged
//   leap             |interval| at or above this is a leap...
//   sameWayAfterLeap ...and the next note going the same way is wanted this
//                    much less (a leap turns back: the line's own grammar)
//   wait             a size is not a line's target again for this many lines
// OCTAVES AND REPEATED SIZES (2026-12-16). Octaves were about 10% of line
// notes before 12-12, 17% since, 22% on 12-16: once a drop takes an interval
// out of lines, the few left that still need the context share all of the
// weight. Of 13 usable signed intervals 9 were secure at every rung
// (RUNG_UPKEEP), and the octave was the scored interval in 28 of 85 lines and
// an earlier, unscored note in 17 more. Two rules:
//   AN EARLIER NOTE NEVER MOVES BY AN OCTAVE (+-12): the octave is in a line
//   only as its drawn target, the last interval.
//   A SIZE WAITS `wait` LINES (+12 and -12 are one size): drawn as a line's
//   target, it is not drawn again until that many other lines have been
//   ASKED, the warm-up's included (`lineTargets`, recorded in beginQuestion;
//   carried through a sitting, whose sessions are often only a few lines
//   long). Fewer sizes to choose from -> a shorter wait (distinct sizes - 1);
//   nothing buildable outside the wait -> the size that has waited longest is
//   let back in first, then the next, before the slot is given up (the label
//   says "early"). So a profile with one secure size gets its lines as before.
const CHAIN = { rate: 0.34, leap: 5, sameWayAfterLeap: 0.3, wait: 4 };
const CHAIN_RUNG_NAMES = { 2: 'in a line', 3: 'as the third note of a line' };
/** The rung a line's note counts at, by its 1-based position (CHAIN): the first two "in a line", the third at 3. */
const chainRungAt = (pos) => (pos <= 2 ? 2 : 3);
// AFTER A TWO-NOTE CHORD IS A CONTEXT RUNG (Caleb, 2026-12-07; kv
// `afterDyad`, `afterDyadTarget`, `noteAfterDyad`). The first single note
// after a dyad or chord question is a harder ask than the same note after
// anything else: on the main profile, first attempts since 11-20, a single
// interval right after a dyad/chord was 65% right (n 3,051) against 73%
// after anything else (n 3,279), at the same average size; a line's first
// note 69% against 84%. Only 11% of the after-dyad misses were the interval
// taken from the dyad's BOTTOM note (which crossGate, 2026-11-15, already
// guards); the rest are ordinary semitone and whole-step misses. So it is
// not the other note pulling him off -- it is finding a single note at all
// with two hands just down. Caleb's rule, as everywhere on the rungs: an
// interval enters this context only once it is secure on its own, and is
// asked there by need.
//   THE NEXT SINGLE NOTE after a dyad/chord question (the plain slot, not a
//   round, no stage pool) is drawn ONLY from intervals secure on their own
//   (engine isSecure; open compounds on their own compound record, as a
//   chain's notes are): weight 1 while not secure after a two-note chord,
//   RUNG_UPKEEP once it is, times the key lean and the engine's centre pull,
//   inside the window and the keyboard, through crossGate, and in the block
//   key at the entry level. Nothing fits (a fresh profile with nothing
//   secure) -> the slot asks what it always did, the hard pool's target.
//   It is framed at the engine's scope 'after dyad' (a cell of its own): the
//   interval's own record and the tier ladder never see it, as they never
//   see a chain's notes -- a harder context must not knock an interval off
//   the rung below. The fallback question is the hard pool's and is scored
//   as it always was.
//   A LINE served right after one: its first note leans by need here too
//   (RUNG_UPKEEP once secure after a two-note chord), on top of its lean
//   "in a line" (buildChain).
//   SCORED: every first note answered right after a dyad/chord question --
//   the single interval's note (whatever chose it), or a line's first note.
//   right = first attempt right; quick = the rule each kind already uses: a
//   single interval started within WIDE.reflexBeats, a line's first note
//   tempoQuick (from the call's last note) and in time.
//   ONE NOTE, TWO RECORDS: a line's first note right after a dyad counts
//   both "in a line" (rung 2) and here. They are different contexts, each
//   asked by its own need, and a record only answers "does this interval
//   hold HERE" -- so one answer is evidence for both, and neither borrows
//   the other's verdict.
// The previous question is a "two-note chord" when its kind is one of these,
// or a placing asked as a dyad (both hands down at once). Not the recovery
// walk's 'dyad retry' / 'dyad transfer': it follows a dyad miss and is never
// scored as a dyad anywhere (DYAD_SPAN_RUNGS keeps it out too).
// 'dyad discrimination' is history (the confusion device was retired
// 2026-12-07); it stays here so the seed reads its rows.
const AFTER_DYAD_KINDS = new Set(['dyad', 'dyad discrimination', 'chord']);
const isSonority = (q) => Boolean(q) && (AFTER_DYAD_KINDS.has(q.kind) || (q.kind === 'placing' && Boolean(q.dyad)));
const AFTER_DYAD_RUNG = 'after'; // kv `afterDyad` = { "after": { "+5": rec } }: one rung
// DROP A RUNG (2026-12-12, Caleb: "If I miss a note repeatedly, yes it
// should drop back a rung"; src/contextrungs.js DROP has the trigger, the
// re-climb and the re-arm). What "the rung below" is, book by book:
//   LINES (melodicRungs)  rung 3 -> rung 2: a two-note line ending on it.
//     Rung 2 -> ALONE: out of lines entirely (neither the scored note nor an
//     earlier one, `lineIntervals`) until it re-climbs on plain questions.
//   DYADS (dyadSpanRungs) 3 -> 2, 2 -> 1 (spanWorkingRung honours the drop;
//     a span dropped from 3 is no two-hand span).
//   AFTER A TWO-NOTE CHORD (afterDyad) -> ALONE: afterDyadTarget and a
//     line's first note after one leave it out.
//   ALONE = the plain question, which re-climbs on DROP.reclimb right and
//   quick plain answers in a row that are NOT right after a two-note chord
//   (`noteAlone`). Such an interval is still secure on its own, so the hard
//   pool would never ask it: the plain slot treats it as unsecured
//   (engine.js nextTargetIndex `asUnsecured`).
// Each book's drops live in its own kv value (`drops`). Nothing here moves a
// tier ladder, the harmonic engine or the chord ladder.
const ALONE = 'alone'; // afterDyad's rung below "after"
const LINE_RUNG_SHORT = { 2: 'in a line', 3: 'as a third note' };
const pct = (x) => `${Math.round(100 * x)}%`;
// THE KEY IS WALKED ON THE RUNGS ONCE THERE ARE RUNGS (2026-12-04, Caleb:
// "once tiers get unlocked, the warm ups should start right in on the tiered
// structure and also give the harmonic ones too"). The one-note walk (the
// prime) was 94 of the first ~400 questions after the rungs shipped, at 94%:
// steps, thirds and fifths secure for months, asked one at a time. So at the
// top stage, with at least one interval secure on its own, the block's
// warm-up is the rung questions themselves -- interval chains and dyads at
// each interval's and span's working rung, exactly as the slots choose them
// -- with every note held to the block's tonal set (the prime's set) and a
// line or dyad that reaches a set tone not yet heard preferred `cover` times
// per such note. It alternates line, dyad (dyad only once dyads are open),
// and ends when every set tone has been heard or after `extra` more
// questions than the walk would have taken. Nothing buildable inside the set
// -> the one-note walk finishes what is left. Below the top stage, or with
// nothing secure, the one-note walk is unchanged ("fine for when nothing is
// mastered"). Warm-up questions are not the block's: they do not count
// toward BLOCK_QUESTIONS, as the prime never did.
const WARMUP = { cover: 3, extra: 2, dyadTries: 6 };
// NO SINGLE-LINE PASSAGES BEFORE TWO VOICES (2026-11-09, Caleb; "I may change
// my mind", so it is one switch). At level 0 the passage family took 49% of
// his sitting (passages 20%, variants 12%, retries 7%, re-anchors 7%) while
// in-phrase accuracy sat flat since October and the single intervals and
// dyads moved. Passages start with duos; from level 1 up everything is as
// before, mono included at its equal share.
const MONO_PASSAGES_BEFORE_DUO = false;
// Plain targets land diatonic in the block key: the ladder still picks the
// width, the SIGN is chosen so the target is in the key whenever either
// direction would be (a 1.3 weight on a 24-entry pool moved nothing).
const DIATONIC_LEAN = 1.3; // a diatonic target whose mirror is chromatic (or off the keyboard)
const CHROMATIC_SIDE = 0.15; // a chromatic target whose mirror is diatonic and feasible; otherwise 1
// THE JUDGMENT WINDOW. After EVERY passage -- clean or not, so its arrival
// says nothing about the verdict -- THE PULSE DROPS. The metronome is the one
// thing in this drill that never moves, so its stopping is the loudest signal
// available and the only one that costs no note. Whatever you play in that
// silence is your answer to "which note did you miss?"; playing nothing says
// "that was clean". Then the click returns and the notes you never reached
// are served as an ordinary call for you to play back -- minus any you named
// in the silence, and any you caught in flight, because nothing is served
// that you have already shown you have. Error estimation before the answer is
// what turns feedback into hypothesis testing (Guadagnoli & Kohl 2001); the
// first version of this asked with a chime and was heard as an error buzzer,
// which is how the drill came by its one rule.
const WINDOW_SEC = 2; // ...or two dropped beats, whichever is LONGER
const WINDOW_BEATS = 2;
// A beat of silence ends an answer, except where the player is recalling
// rather than echoing: a retry or a variant waits two.
const QUIET_BEATS = { retry: 2, variant: 2 };
// A re-metered excerpt's beat is the length of a sixteenth, and "a beat of
// silence means you are done" then cuts an answer off in four tenths of a
// second. Every wait measured in beats gets this floor in real time.
const MIN_QUIET_S = 0.8;
// ANSWER WITHIN FOUR BEATS OR THE SESSION ENDS (2026-10-27, Caleb's rule, to
// keep answers reflexive rather than worked out). At the exact stage, a
// question whose call has finished and whose answer has not STARTED within
// this many of its own beats ends the session, exactly as the ten seconds of
// silence always did: the drill cannot tell a blank from a player who has
// walked away, so it neither records a miss nor asks into an empty room.
// Since he switched to answering by reflex (10-24 21:56) he started within
// 4 beats of the call's end on 1,580 of 1,581 questions. Exempt: the
// judgment window (nothing is an answer there), the echo game's empty
// collect, a wait that cannot end (a stuck key keeps the stage timeout), the
// lower stages (beginners keep their long timeouts), and the lobby's wait for
// an anchor after a chord (lobby.js keeps the stage timeout).
const ANSWER_START_BEATS = 4;
// A SESSION ENDS ON ITS OWN, ON A SUCCESS (2026-09-28). Everyone who tried it
// asked for a clean way to stop; the only way out was ten seconds of silence
// with the pulse still running, mid-question. Past `afterMs` the session ends
// on the next phrase played pitch-clean (a first asking, a retry or a
// variant), before its judgment window; past `afterMs + graceMs` on the next
// correct answer of any kind, so a player who never gets a phrase clean is
// not held there. The clock runs until the PROFILE closes (2026-11-13): a note
// on the session-over clicks plays on without restarting it; playing the
// chord again starts another twenty minutes. How a session ends is most of how it is remembered
// (Kahneman et al. 1993, peak-end), and remembered is what brings someone
// back. The ending sound is the end-of-session clicks, as always: no cue.
export const WRAP = { afterMs: 20 * 60e3, graceMs: 5 * 60e3 };
// THE ROUND (2026-10-05, Caleb's design). A canon on single intervals: each
// call sounds ON THE BEAT ITS PREVIOUS ANSWER IS DUE, so the answer is played
// while the next call is heard -- the ear-hand span of playing by ear in real
// time (Sloboda 1974's eye-hand span, Keller's prioritized integrative
// attention). It runs on automatic components or not at all (Schneider &
// Shiffrin 1977): the old round fired on five lucky clean intervals and went
// 2 for 14 in its two lives (09-24, 10-05), both times a surprise.
// - UNLOCKED ONCE, NEVER LOCKED: duo passages at `duoNotes` AND the last
//   `reflexN` plain intervals `reflexRate` right and started within
//   `reflexBeats` beats. kv `canon` keeps it. It will surprise him once,
//   whatever we do; after that it is simply what a plain interval is.
// - SIX CALLS, ONE DIFFICULTY. All six right and within tolerance of their
//   beat is a win; the first wrong or off-beat answer loses. The call that was
//   already sounding when he missed is still answered and graded -- he heard
//   it -- and nothing follows it. No cue for either ending: his last note
//   sounds alone, he stops, and a beat of silence brings the next question.
// - A WIN RAISES THE DIMENSION IT WAS PLAYED ON (tempo, lead, or interval
//   width past the ladder); a loss never lowers anything.
// - GRADED EXACTLY LIKE A PLAIN INTERVAL: the ladder, confusions, the stage.
//   Every answer has its own beat, so time says which call a note answers.
const ROUND = { calls: 6, duoNotes: 8, reflexN: 40, reflexRate: 0.8, reflexBeats: 2, leads: [4, 3, 2], tempoStep: 6, tempoMax: 4 };
// THE REWORK (2026-10-24, Caleb's design): PAST THREE MISSED NOTES, THE
// INTERVALS HE MISSED ARE ASKED AGAIN, ON THEIR OWN, IN THREE KEYS.
// Past a certain number of missed notes the corrective loop stops working,
// and the data says exactly where. Correction accuracy by how many notes the
// passage missed (2026-09-11..18, first askings, the correction served two
// questions later):
//
//     missed   n    graded notes   note acc   whole correction right
//        2     21       1.0           81%            81%
//        3     34       1.5           59%            62%
//        4     32       2.1           53%            47%
//        5     20       3.1           41%            20%
//        6      5       4.4           27%            20%
//
// At two it works, because the correction hands you the first note and asks
// for one: a reference, then a step. At three and past it, the correction
// turns into a list of pitches with no run-up and the answer is a guess. So
// `minMissed` stays where the cliff is, and what replaces the correction and
// the retry past it is what changed.
//
// HISTORY: THE CHAIN (2026-10-11..23) walked the missed span of the passage
// as placed, one note longer per clean step (forward chaining, Ash & Holding
// 1990). It met its declared target -- 91% of notes right inside the walk,
// against >= 80% -- and the next COLD asking of that phrase on a later day
// came back clean 31% (n=35, profile C3-G3-E4-B4) against 12% before chains
// existed. But that is memory for ONE phrase: woodshedding a narrow motor
// sequence, not the ear. Caleb, 2026-10-24: drill the intervals I missed, a
// few times, in a variety of ways -- "Ask the intervals the way they were
// when I missed them. Then in another key. Then another. Then move on. All
// graded."
//
// So: the signed interval of each missed note, from the WRITTEN previous note
// in its voice (a voice's first note has none and is skipped, as is a
// unison), first occurrence order, de-duplicated, at most `maxIntervals`.
// Each is asked three times as a plain single interval: (a) AS MISSED, from
// the written note as placed (the hand is re-anchored there first), (b) from
// another pitch class, (c) from a third -- the note under the hand when it
// qualifies, else the nearest start that does, re-anchored. Then the next
// interval, then the ordinary drill (nothing forces a passage).
// GRADED AS REMEDIATION IS: scope 'interval', the interval's own record
// (acc, reflex, secure) and the ratchet, the stage; secure or not -- it was
// missed in context, so the hard pool's filter does not apply. Not the
// block's (KEYED_KINDS): (b) and (c) are other keys on purpose, except at the
// entry level, where both notes stay in the block key (C major).
// NO RETRY FOLLOWS, as with the chain: the phrase's failed first asking has
// already set it due tomorrow, and that next cold asking stays its test.
const REWORK = {
  minMissed: 3, // at two the correction already works; this starts past the cliff (table above)
  maxIntervals: 3, // distinct missed intervals reworked per passage
  asks: 3, // as missed, another key, a third key
};
// Kinds that use the block key: what a block counts. Not 'rework': its second
// and third asks are other keys by design (REWORK).
const KEYED_KINDS = new Set(['interval', 'round', 'gesture', 'interval chain', 'discrimination', 'remediation', 'passage', 'variant']);
// Once a level is dropped, the interval-confidence gate cannot lift it again for this long.
const POLY_DEMOTE_HOLD_MS = 24 * 60 * 60 * 1000;
// Bursts closer than this are one sitting: the key, the warm-up and the loops carry over.
const CARRY_MS = 30 * 60 * 1000;
// Polyphony levels and how they are earned (see polyLevel()).
// THREE VOICES BEFORE FOUR (2026-09-25). Listeners count three concurrent
// voices with ~10% error and four with ~50% (Huron 1989, Bach excerpts:
// "one, two, three, or many"). Caleb, on the one-chord chorales: "I was
// getting them right because I knew there were 4 voices, not because I
// could hear them." So a three-voice rung sits between duo and chorale.
// Its excerpts come from sources built into corpus/local/ (git-ignored; see
// corpus/README.md); with none, the rung is stepped over both ways.
// Stored levels are INDICES: `kinds: 5` marks a record already renumbered.
export const POLY_KINDS = ['mono', 'duo', 'trio', 'chorale', 'poly'];
// Voices striking together fuse (Huron 1989); a trio excerpt where every
// onset is all three voices at once is wanted this much less.
const TRIO_TOGETHER_PENALTY = 0.6;
const POLY = {
  window: 12, // passages of a level's kind judged for promotion/demotion
  // PER NOTE, not per passage (2026-09-22): the level is judged on the notes
  // of the window's first askings pooled -- sum exact / sum graded -- in the
  // dyad rungs' band. A passage verdict cannot judge texture: the length
  // controller (grow on 2 clean in a row, shrink on 3 misses) holds the
  // clean rate near 43% BY DESIGN at every level, so a 30% floor was noise
  // around its setpoint and a 70% bar was unreachable. The window that
  // demoted Caleb on 2026-09-21 was 3/12 clean and 80% of its notes right.
  promoteNote: 0.85,
  demoteNote: 0.65,
  // DEMOTION IS THE LAST RESORT (2026-09-30). A window that sinks under
  // `shortNote` holds the level's passages at their SHORTEST (LEN.min) until
  // it climbs back to `shortUntil`; then the length controller grows them
  // again from there. The level drops only on a window under demoteNote made
  // ENTIRELY of passages asked short -- he cannot hold the texture even at
  // its shortest. WHY: per-note accuracy is not length-free after all (duo,
  // 09-22..30: 4-5 notes 83% n=109, 6-7 notes 74% n=40), so the length
  // controller, growing on two clean in a row, carried duo from 4.7 notes to
  // 6.2 and on to 8, and the window followed it down: 84% at 08:14 on 09-30,
  // 72% at 08:23, demoted at 63% at 21:38 -- Caleb: "they kept getting
  // harder until they suddenly stopped." 72% is under where his long duos
  // sit (74%); 80% is reachable short (83%) and above it, so it does not
  // re-enter at once. No promotion while held short.
  shortNote: 0.72,
  shortUntil: 0.8,
  shortMinRows: 6, // a window this thin is noise: do not hold short on it
  melodicTiersForDyads: 6, // melodic tiers unlocked before dyads begin (through the M6)
  masteredForDyads: 6, // ...and this many intervals mastered: dyads wait for interval confidence, not passages
  harmonicTiersForChorale: 4, // harmonic tiers unlocked before anything past two voices (trio, then chorale)
  // HISTORY (the chord gate until 2026-10-27; CHORD_LADDER replaces it).
  // Harmonic tiers before three-note chords join the dyads. TWO, not three:
  // the tier ladder was tuned on the melodic engine, which has 30x the data,
  // and a rung of it means very little at n=81. More to the point, TWO NOTES
  // ARE AMBIGUOUS AND THREE ARE NOT -- E-C is a m6 that could be C major, Am7
  // or F6; E-G-C is C major in first inversion and nothing else. Function
  // appears at three notes, so gating the sonorities behind a ladder earned
  // on two-note asks holds back the very thing that gives the interval its
  // meaning (McLachlan 2013: hearing out chord tones tracks familiarity with
  // the TYPE). Caleb, 2026-09-12, on why decades of naming bare sixths never
  // took: "I need to hear and play them in a chord to learn them."
  // That gate (`harmonicTiersForChords: 2`, sevenths at tiers >= 5) never
  // closed: see CHORD_LADDER for why, and for what reads the chords now.
  // HALF THE PLAIN SLOT IS DYADS ONCE THEY ARE OPEN (2026-12-16; it was every
  // third question): the harmonic rungs lag the melodic ones. The pattern is
  // two dyad slots, then two melodic ones -- NOT one and one: an interval
  // dropped back to alone re-climbs only on answers that are not right after
  // a two-note chord (DROP, `noteAlone`), and the second melodic question of
  // each pair is the one that never is. `plainQuestions` carries through a
  // sitting, or its short sessions would all open on the two dyads and the
  // share would run past half.
  // A THIRD UNTIL EVERY MELODIC SIZE IS OPEN (2026-12-17). Half is for a
  // player whose harmony trails a finished melodic ladder. Dyads open at six
  // of the twelve sizes, and a ladder still climbing needs its melodic
  // questions: until the last size is open, every `earlyEvery`th plain
  // question is a dyad, as it was before 12-16 (`dyadTurn`).
  earlyEvery: 3,
  dyadSlots: 2, // dyad slots in a row...
  melodicSlots: 2, // ...then this many melodic ones
  chordEvery: 3, // every third dyad slot is a chord, as far as the chord ladder is open
  historyMax: 200,
};
// A small, repeated set of chord shapes above a fixed bass (McLachlan 2013:
// hearing out chord tones tracks familiarity with the TYPE).
const CHORD_SHAPES = [[4, 7], [3, 7], [3, 8], [4, 9], [4, 7, 10]];
// THE CHORD LADDER: A SHAPE OPENS WHEN EVERY INTERVAL INSIDE IT IS MASTERED
// AS A DYAD (2026-10-27, `openChordShapes`, kv `chordLadder`). Caleb: "dyads
// are mastered before triads and triads are mastered before seven chords",
// and triads should not be on at all until the dyads are mastered.
// PER INTERVAL. Every simple span 1..12 has its own window of the last
// `spanWindow` plain dyads of that span (kind 'dyad', within an octave), entry
// 1 when both notes were right AND the answer started within
// WIDE.reflexBeats. A span is MASTERED with >= `spanMin` entries at >= `open`.
// A shape is OPEN when every pair of its notes is a mastered span: [4,7] ->
// 4, 7, 3; [3,7] -> 3, 7, 4; [3,8] -> 3, 8, 5; [4,9] -> 4, 9, 5; [4,7,10] ->
// 4, 7, 10, 3, 6, 3 -- so triads open one by one, and a shape stops being
// served the moment one of its spans falls out of mastery. THE SEVENTH CHORD
// also needs the triads to have earned it (`sevenths`): the triad window (b),
// the last `window` triads, full and >= `open`. Order: dyads -> triads ->
// sevenths. No open shape -> the chord slot serves a dyad (the dyadSlot
// fallback it always had). Slot cadence (every third dyad slot,
// POLY.chordEvery) and build direction unchanged.
// CHORDS CAN BE TAKEN AWAY (only interval ladders ratchet: "everything else
// can be taken away"): (c) the seventh window under `close` with >= `minClose`
// entries since sevenths were earned -> sevenths closed (and re-earning needs
// 12 fresh triads); (b) the triad window under `close` with >= `minClose`
// entries since the triads last closed -> TRIADS CLOSED: every span must be
// mastered again on dyads played after the close (`spanSince` reset), so
// they cannot reopen on the very answers that preceded the failure. Every
// window is read only on entries since its last reset (`since`); every
// change is logged, per shape ("chords: major triad opened (dyads 3, 4, 7
// mastered)").
// WHY. The chords were gated on HARMONIC TIERS (>= 2, sevenths >= 5), and the
// one-ear charging rule (judgeSonority) puts a dyad miss on the MELODIC ear,
// so the harmonic engine has never recorded a miss: every harmonic size reads
// acc 1.00 (n 13-24), and since the 10-23 ratchet its 12 tiers never close.
// THE HARMONIC ENGINE'S ACC IS NOT A MASTERY MEASURE FOR DYADS under the
// one-ear rule, so both gates were always open. Since he switched to
// answering by reflex (2026-10-24 21:56; every single-interval answer now
// starts within 2 beats), C3-G3-E4-B4: seventh chords 1 of 12 fully right
// (14/22 before, slowly), triads 8 of 42 (44/95 before), dyads within an
// octave 40 of 70 right (54.3% right AND quick). By span, both notes right:
// 1: 6/6, 2: 4/4, 3: 3/8, 4: 4/7, 5: 2/8, 6: 5/5, 7: 2/4, 8: 2/4, 9: 3/6,
// 10: 3/5, 11: 2/7, 12: 4/6 -- THE SIZES HE IS BEST AT ARE THE ONES TRIADS DO
// NOT USE, which a single pooled dyad window (this rule's first draft) hid.
// Seeded once from history (runOnce 'chord-ladder-seed-2026-10-27'); on his
// 10-27 copy no shape is open.
const CHORD_LADDER = { window: 12, spanWindow: 6, spanMin: 5, open: 0.8, close: 0.65, minClose: 6 };
const CHORD_NAMES = { '4,7': 'major triad', '3,7': 'minor triad', '3,8': 'major triad, first inversion', '4,9': 'minor triad, first inversion', '4,7,10': 'dominant seventh' };
/** Every pair of a shape's notes (bass 0 + the shape), as simple sizes, distinct, ascending. */
const shapeSpans = (shape) => {
  const notes = [0, ...shape];
  const out = new Set();
  for (let i = 0; i < notes.length; i += 1) for (let j = i + 1; j < notes.length; j += 1) out.add(simpleOf(notes[j] - notes[i]));
  return [...out].sort((x, y) => x - y);
};
// Passage TEXTURE only: the dyads left this ladder on 2026-09-12 (dyadsOpen).
const LEVEL_NAMES = ['melody only', 'two voices', 'three voices', 'four-part chorales', 'both hands'];
// THE DYAD RUNGS (Caleb, 2026-09-20; see dyadSlot). A dyad is a DEPARTURE from
// the anchor: both notes are measured from the note being left, and the
// bottom note is no longer named for the player. Three rungs, in order:
//   1  contains the anchor -- one retrieval; the common tone is REQUIRED and
//      graded as a unison (a row, never an engine skill)
//   2  does not contain it -- two retrievals from the anchor being left
//   3  two hands to two hands -- each hand from its own anchor, the dyad
//      before it; only ever served right after a dyad, chained
// EACH SPAN CLIMBS ITS OWN RUNGS (Caleb, 2026-12-04; `DYAD_SPAN_RUNGS`, kv
// `dyadSpanRungs`, src/contextrungs.js). Until today ONE rung served every
// dyad (`DYAD_RUNG`, kv `dyadRung`: a per-retrieval band, 85/65, cooldown 8),
// and the pooled score was carried by the easy sizes. Since 11-20 rung 2 has
// been about 45% both-notes-right for EVERY span -- including spans at 96-98%
// on rung 1 -- while sizes weak even on rung 1 were promoted anyway (P4 74%
// right / 42% quick, M6 69% / 23%). Now every simple span 1..12 has a record
// per rung (the engine's record and test: right and quick, n >= 3, acc >=
// 0.9, reflex >= 0.8), its WORKING RUNG is the lowest it is not secure at,
// and the dyad slot serves each span at its own (dyadRungFor), never below
// it (2026-12-04, Caleb): rung 2 is the setup every two-hand dyad is chained
// from, so a slip at rung 2 drops a rung-3 span back by itself; nothing at
// rung 2 holds a note, so a rung-1 slip goes unseen there (accepted -- the
// held note is still asked in two-hand dyads where a hand stays and in the
// placings). Secure at all three = asked at RUNG_UPKEEP. A wide dyad (> 12) is its own
// skill (WIDE) and stays out, as it stayed out of the old controller.
// SCORED per plain, non-wide dyad QUESTION (judgeSonority): right = both
// notes right on absolute pitch (on rung 1 the common tone is one of them);
// quick = right and started within WIDE.reflexBeats -- `behind`, the line the
// harmonic engine's span reflex and the chord ladder draw. Rung: two-hand ->
// 3, contains the anchor -> 1, else 2. Seeded once from the sonorities table
// (runOnce 'dyad-span-rungs-seed-2026-12-04'). The old kv `dyadRung` row is
// left where it is, unread. It never moves the harmonic engine or the chord
// ladder. Still a DIET, not a gate: what the slot serves, never whether duo
// passages are served.
// Both ears predicting a dyad note at or above this is a PROGRESSION miss
// (judgeSonority). It was DYAD_RUNG.high, the old controller's promote line.
const PREDICTS_FINE = 0.85;
const DYAD_RUNG_NAMES = { 1: 'on the note you are on', 2: 'away from the note you are on', 3: 'each hand from its own note' };
// A WIDE DYAD IS ASKED BEFORE IT IS NEEDED (2026-09-24). Every duo and
// chorale opens with a placing -- keep the note you are on, put the other
// hand 12 to 24 semitones below -- and until now that was the ONLY compound
// harmonic question in the drill: 0 of 586 dyads and 0 of 260 chords were
// wider than an octave, against 337 compound placings at 64% (100% within an
// octave). The melodic engine has always asked a secure interval an octave
// wider now and then; dyads never did. So a secure span is asked an octave
// wider this often (up to two octaves: placings reach 24). Credited on the
// simple span like every dyad (judgeSonority folds it); an octave-only miss
// is harmonicOk and charged to the departure, as it already was. The 09-20
// note "wide cold dyads were 9/9" was nine trials; 337 placings supersede it.
// Since 2026-10-27 only an OPEN compound size is asked (WIDE_LADDER).
const DYAD_WIDE_RATE = 1 / 3;
// A close dyad span already mastered (CHORD_LADDER) is drawn this much less
// often than one that is not, until it slips (see dyadSlot, 2026-10-31).
const MASTERED_SPAN_LEAN = 0.25;
// A WIDE SPAN IS ITS OWN SKILL, AND THE SKILL IS A REFLEX (2026-09-24).
// Interval class is not a first-order percept (Deutsch: octave-scrambled
// melodies go unrecognised) and harmonic intervals are identified by the
// DISTANCE between the tones (Rogala et al. 2017), so a tenth is not credited
// to the third: each size 13..24 has its own record (kv `wideDyads`), never
// the harmonic engine's. And the aim is retrieval, not calculation (Logan
// 1988): an answer counts as REFLEX when it is right AND started within
// `reflexBeats` of the call. Caleb's data drew that line: dyads started
// within 2 beats 93% right, 3-4 beats 67%; placings 85% within 2 beats and
// 47% at 8+ -- and only 20 of 297 placings started within 2. Three uses:
//   B  a duo/chorale is weighted by how reflexive its placing span is
//      (`floor` for a span never reflexive; a preference, never a gate);
//   C  a player who has NEVER reached duo waits for `entry` reflex over the
//      last `window` wide dyads/placings (an entry gate: it never demotes);
//   and the declared measure of progress: placings started within 2 beats
//   (7% on 09-24) and placing accuracy (64%) should rise, duo per-note
//   accuracy should not fall. If they do not move, the theory is wrong.
const WIDE = { alpha: 0.15, reflexBeats: 2, window: 12, entry: 0.65, floor: 0.15 };
// THE WIDE DYAD LADDER (2026-10-27, `wideOpenSizes`, kv `wideDyads.open`). The
// dyad slot's wide ask may only produce a compound size that is OPEN, in the
// melodic compound order, unsigned (COMPOUND_WIDTHS: 14, 13, 15, 16, 17, 19,
// 24, 21, 20, 22, 23, 18). WHY: the wide ask required only the simple span's
// harmonic acc >= 0.8, which reads 1.00 for every size (see CHORD_LADDER), so
// every size 13..24 was served: C3-G3-E4-B4 since 10-24 21:56, wide dyads 4 of
// 50 both notes right -- all four minor ninths; spans 14-24 0 of 42. Caleb:
// "ninths, tenths, and elevenths are mastered before twelfths."
// It RATCHETS (it is intervals): `start` 2 = both ninths open, for every
// profile (his choice: minor ninths are the only wide dyads he gets, major
// ninths 0 of 4, and in the melodic order M9 comes first). The next size opens
// when the NEWEST open size's own WIDE record is secure -- n >= `n`, acc >=
// `acc`, reflex >= `reflex` (the engines' isSecure numbers) -- and never
// closes. ONLY THE NEWEST is read, as on the melodic ladders: with both ninths
// open the third (15) waits on 13, not on the M9, which stays in the draw and
// is asked as often as any open size. Placings feed the same per-size records
// (noteWide), so a placing can open the next size too; placings, the duo
// entry gate and placingLean read the records exactly as before.
const WIDE_LADDER = { start: 2, n: 3, acc: 0.9, reflex: 0.8 };
const WIDE_KINDS = new Set(['dyad', 'dyad discrimination', 'placing']);

export class Drill {
  /**
   * @param {object} deps
   * @param {import('./audio.js').Audio} deps.audio
   * @param {import('./db.js').Db} deps.db
   * @param {import('./range.js').RangeTracker} deps.range
   * @param {(lo: number, hi: number, fluentMs: number, name: string) => import('./engine.js').AdaptiveEngine} deps.makeEngine
   * @param {import('./phrases.js').PhraseBank|null} deps.phrases   melodic bank
   * @param {import('./phrases.js').PhraseBank|null} [deps.poly]    polyphonic bank
   * @param {(msg: string) => void} deps.log
   * @param {number} [deps.bpmOverride]  debugging only
   * @param {() => void} [deps.onSessionEnd]  the sitting is over: src/lobby.js sends it to the pi
   * @param {{afterMs: number, graceMs: number}} [deps.wrap]  when a session ends on its own (WRAP)
   */
  constructor({ audio, db, range, makeEngine, phrases, poly = null, log, bpmOverride = null, onSessionEnd = null, wrap = WRAP }) {
    this.keysDown = new Set(); // every key currently down, graded or not
    this.lastReleasedAt = null; // audio time of the last key-up
    this.audio = audio;
    this.db = db;
    this.range = range;
    this.makeEngine = makeEngine;
    this.phrases = phrases;
    this.poly = poly;
    this.log = log;
    this.bpmOverride = bpmOverride;
    this.onSessionEnd = onSessionEnd;
    this.wrap = wrap;
    this.clockCarry = null; // the WRAP clock of a session that ended while the profile stayed open
    this.polyStore = db.kv('poly');
    this.lenStore = db.kv('passageLen');
    this.carryStore = db.kv('carry');
    this.stageStore = db.kv('stage');
    this.roundsStore = db.kv('rounds'); // one record per run (the log of rounds)
    this.canonStore = db.kv('canon'); // { unlockedAt, levels }: the round, once earned (ROUND)
    this.wideStore = db.kv('wideDyads'); // wide spans as their own skills (WIDE)
    this.chordStore = db.kv('chordLadder'); // which chord shapes are open (CHORD_LADDER)
    // The context rungs (src/contextrungs.js), re-read at every session start
    // like the engines: rungs 2-3 of a melodic interval (CHAIN) and rungs 1-3
    // of a dyad span (DYAD_SPAN_RUNGS).
    this.melodicRungs = new RungBook(db.kv('melodicRungs'));
    this.spanRungs = new RungBook(db.kv('dyadSpanRungs'));
    this.afterDyad = new RungBook(db.kv('afterDyad')); // the first single note after a two-note chord (AFTER_DYAD_KINDS)
    this.placingSpans = new Map(); // phrase id -> its placing span
    this.len = this.lenStore.load() || {};
    // The overall window (LEN) starts from the history already on record, so
    // an existing profile's lengths respond from its first passage.
    if (!Array.isArray(this.len.recent)) this.len.recent = db.recentGraded(LEN.window).map((r) => (r.correct ? 1 : 0)).reverse();
    if (!Number.isFinite(this.len.graded)) this.len.graded = 0;
    this.state = 'IDLE';
    this.clockOffset = performance.now() / 1000 - audio.now;
    this.stage = new Stage(db.recentIsolated(20), this.stageStore.load()?.name ?? null);
  }

  // --- clocks --------------------------------------------------------------

  perfToAudio(perfMs) {
    return perfMs / 1000 - this.clockOffset;
  }

  audioToPerf(audioS) {
    return (audioS + this.clockOffset) * 1000;
  }

  syncClock(alpha = 1) {
    const o = performance.now() / 1000 - this.audio.now;
    this.clockOffset += alpha * (o - this.clockOffset);
  }

  // --- input ---------------------------------------------------------------

  onNoteOn({ note, velocity, at, port }) {
    this.audio.startVoice(note, velocity);
    this.keysDown.add(note);
    // A DIFFERENT CONTROLLER IS A DIFFERENT KEYBOARD. A session captures
    // lo/hi once in startSession, and observe() only fires on a note OUTSIDE
    // the current port's stored range -- so switching from the 25-key to the
    // 88 mid-sitting left the session running on the 25-key's bounds, with
    // everything above them outside the stage window and the anchor being
    // dragged back. Nothing ever signalled the change, because on the 88 at
    // 32..100 there is no note he can play that is out of range. The switch
    // itself is the signal.
    const switched = Boolean(port) && port !== this.range.portName;
    if (switched) this.range.setPort(port);
    if (this.range.observe(note) || switched) {
      this.rangeDirty = true;
      const { lo, hi } = this.range.current;
      this.log(switched ? `  keyboard now ${port} (range ${lo}..${hi})` : `range widened to ${lo}..${hi}`);
    }
    if (velocity < MIN_VELOCITY) return;
    if (this.state === 'IDLE') {
      this.startSession(note);
      return;
    }
    this.lastInputAt = performance.now();
    this.lastPlayedAt = this.perfToAudio(at); // any key, fumbles included
    this.handleAnswer(note, velocity, this.perfToAudio(at));
  }

  // --- tempo ---------------------------------------------------------------

  /**
   * The shortest note worth asking for, in seconds: one number per session,
   * from whether recent fast notes were actually played cleanly. It can only
   * ever slow a question down (see src/tempo.js); tempo itself belongs to the
   * excerpt and is set in beginQuestion().
   */
  sessionFloor() {
    const rows = [];
    for (const r of this.db.recentPassageNotes(FLOOR_WINDOW)) {
      const phrase = this.phrases?.byId.get(r.phrase_id) ?? this.poly?.byId.get(r.phrase_id);
      if (!phrase) continue; // a phrase the corpus no longer has
      // In a re-metered excerpt the shortest note IS the beat, so beat_ms is
      // already how long it lasted; scaling by minDur again would report a
      // sixteenth that ran at 0.4s as having flown by at 0.1s.
      const remetered = Boolean(remeterPlan(phrase));
      rows.push({ fastestSec: (remetered ? r.beat_ms : phrase.minDur * r.beat_ms) / 1000, clean: Boolean(r.correct && r.in_time) });
    }
    return floorFromHistory(rows);
  }

  /** The tempo for a question: what its music wants; before two voices, the interval pulse (INTERVAL_TEMPO). */
  questionTempo(q) {
    if (this.bpmOverride) return this.bpmOverride;
    if (q.tempo) return q.tempo; // a window or its correction keeps the passage's pulse
    if (q.phrase) return passageTempo(q.phrase, this.floorSec);
    // A round on the tempo dimension is the one place a question is quicker
    // than its music wants: the tempo returns to INTERVAL_BPM when it is over.
    if (q.round && q.roundDim === 'tempo') return INTERVAL_BPM + ROUND.tempoStep * q.roundLevel;
    return this.intervalTempoOn() ? this.intervalBpm : INTERVAL_BPM;
  }

  /** The interval pulse moves only before two voices are earned (INTERVAL_TEMPO). */
  intervalTempoOn() {
    return !this.bpmOverride && (this.polyState?.level || 0) === 0;
  }

  /** One answer into the interval pulse: a run of quick right answers speeds it, a miss slows it. */
  /**
   * QUICK, FOR THE INTERVAL TEMPO: started within WIDE.reflexBeats of the
   * call's LAST onset (2026-11-13). `behind` counts from the call's first
   * note, so a gesture (target, then a step a beat later) answered as
   * promptly as an interval read a beat slower and never counted: on
   * E4-Gs4-B4-2vgy 8 of 8 gestures were "slow" (3-4 behind) while 16 of 16
   * intervals were quick, a gesture came every third question, and the pulse
   * sat at 72 for the whole sitting. Replayed with this rule it reaches 80.
   * Single intervals, dyads and chords have one call onset: unchanged.
   */
  tempoQuick(q) {
    if (this.behind == null) return false;
    const lastB = Math.max(0, ...q.notes.filter((n) => !n.silent).map((n) => n.b));
    return (this.startedB ?? 0) + this.behind <= lastB + WIDE.reflexBeats;
  }

  stepIntervalTempo(right, quick) {
    if (!this.intervalTempoOn()) return;
    const t = INTERVAL_TEMPO;
    const before = this.intervalBpm;
    if (!right) {
      this.tempoRun = 0;
      this.intervalBpm = Math.max(t.min, before - t.step);
    } else if (quick) {
      this.tempoRun += 1;
      if (this.tempoRun >= t.run) {
        this.tempoRun = 0;
        this.intervalBpm = Math.min(t.max, before + t.step);
      }
    } else {
      this.tempoRun = 0;
    }
    if (this.intervalBpm !== before) this.log(`  interval tempo ${this.intervalBpm > before ? 'up' : 'down'} to ${this.intervalBpm} bpm (${right ? `${t.run} right and quick in a row` : 'a miss'})`);
  }

  // --- polyphony level -----------------------------------------------------

  /**
   * The level is earned, never set. Promotion needs the NOTES of the last
   * POLY.window first-asked passages of the current level's kind at least
   * 85% right, pooled (plus, for the first steps, enough tiers unlocked on
   * the relevant engine); demotion follows a window under 65%. Per note,
   * because length is the length controller's to set: see POLY. Lower kinds
   * keep being asked at every level.
   * The FIRST step (dyads) is the exception: it waits on interval confidence
   * (tiers open and intervals mastered), not on melodic passages -- a dyad
   * is an interval played together, not a phrase.
   */
  polyLevel() {
    const st = this.polyStore.load() || { level: 0, history: [] };
    if (!this.poly) return { ...st, level: 0 };
    // Rows from before 2026-09-22 carry only a passage verdict; they cannot
    // vote on a per-note rule, so they are not in the window at all.
    const recent = (kind) => st.history.filter((h) => h.kind === kind && h.notes > 0).slice(-POLY.window);
    const rate = (rows) => {
      const notes = rows.reduce((t, h) => t + h.notes, 0);
      return notes ? rows.reduce((t, h) => t + h.exact, 0) / notes : 0;
    };
    if (st.kinds !== POLY_KINDS.length) {
      // renumber a record from before the trio rung: chorale 2 -> 3, poly 3 -> 4
      if ((st.level || 0) >= 2) st.level += 1;
      if ((st.reached ?? 0) >= 2) st.reached += 1;
      st.kinds = POLY_KINDS.length;
    }
    let level = st.level || 0;
    const cur = recent(POLY_KINDS[level]);
    // Held short (POLY.shortNote): released once the window has climbed back.
    const released = Boolean(st.short) && rate(cur) >= POLY.shortUntil;
    if (released) st.short = false;
    // C (WIDE): the first duo waits for wide spans answered by reflex. Only
    // a player who has never reached duo; the window judges everyone else.
    if ((st.level || 0) >= 1) st.reached = Math.max(st.reached ?? 0, st.level);
    if (level === 0) {
      const held = st.demotedAt && Date.now() - st.demotedAt < POLY_DEMOTE_HOLD_MS;
      const entry = (st.reached ?? 0) >= 1 || this.wideEntryOpen();
      if (!held && entry && this.engine.state.tiersUnlocked >= POLY.melodicTiersForDyads && this.engine.masteredCount() >= POLY.masteredForDyads) level = 1;
    } else if (!st.short && !released && cur.length >= POLY.window && rate(cur) >= POLY.promoteNote && level < POLY_KINDS.length - 1) {
      const gate = level === 1 ? this.harmonic.state.tiersUnlocked >= POLY.harmonicTiersForChorale : true;
      if (gate) level += 1;
      while (level < POLY_KINDS.length - 1 && !this.polyKindAvailable(POLY_KINDS[level])) level += 1;
    } else if (level > 0 && cur.length >= POLY.window && rate(cur) < POLY.demoteNote && cur.every((h) => h.short)) {
      level -= 1;
      while (level > 1 && !this.polyKindAvailable(POLY_KINDS[level])) level -= 1;
      st.demotedAt = Date.now();
    } else if (level > 0 && !st.short && cur.length >= POLY.shortMinRows && rate(cur) < POLY.shortNote) {
      st.short = true;
    }
    if (level !== (st.level || 0)) {
      // the passages that earned the change don't count again at the new level
      st.history = st.history.filter((h) => h.kind !== POLY_KINDS[st.level || 0]);
      st.short = false;
    }
    st.level = level;
    return st;
  }

  /**
   * DYADS AND CHORDS RUN ON INTERVAL CONFIDENCE, NEVER ON THE POLYPHONY
   * LADDER. A dyad is an interval played together and a chord is a sonority;
   * neither has anything to do with whether two melodic VOICES can be held
   * apart in a Bach excerpt. Tying them together meant a bad night on duo
   * passages switched off the only harmonic practice in the drill -- and the
   * harmonic engine has had 81 trials in the lifetime of the profile against
   * the melodic engine's 2,395, with the harmonic m6 asked exactly ONCE.
   * (2026-09-10 already moved PROMOTION onto interval confidence; demotion
   * was still dragging the dyads down with the passages.) The entry bar is
   * unchanged -- the same tiers and mastered counts as before -- it simply
   * cannot be taken away by a passage result any more. The poly ladder keeps
   * governing passage TEXTURE (`passageKinds`), which is what it is for.
   * Independent of `this.poly`: a dyad is built from the anchor, so it needs
   * no polyphonic corpus.
   */
  dyadsOpen() {
    return this.engine.state.tiersUnlocked >= POLY.melodicTiersForDyads
      && this.engine.masteredCount() >= POLY.masteredForDyads;
  }

  /**
   * Is the current plain question (`plainQuestions`, 1-based) a dyad slot?
   * 0 = melodic, else which dyad slot of the sitting it is (1, 2, 3...), for
   * the chord cadence. POLY.earlyEvery until the last melodic size is open,
   * then POLY.dyadSlots / melodicSlots.
   */
  dyadTurn() {
    const n = this.plainQuestions;
    if (this.engine.state.tiersUnlocked < TIER_WIDTHS.length) return n % POLY.earlyEvery === 0 ? n / POLY.earlyEvery : 0;
    const cycle = POLY.dyadSlots + POLY.melodicSlots;
    const at = (n - 1) % cycle; // 0-based place in the pattern
    return at < POLY.dyadSlots ? Math.floor((n - 1) / cycle) * POLY.dyadSlots + at + 1 : 0;
  }

  recordPolyOutcome(kind, clean, exact, notes) {
    const st = this.polyState;
    // `short`: asked while the level was held short -- only a window of these can demote it.
    st.history.push({ kind, clean, exact, notes, ts: Date.now(), short: Boolean(st.short) && kind === POLY_KINDS[st.level || 0] });
    if (st.history.length > POLY.historyMax) st.history.splice(0, st.history.length - POLY.historyMax);
    this.polyStore.save(st);
    // THE LEVEL IS RE-READ HERE, not only at startSession. A sitting can run
    // half an hour, and the passage that fills the judging window usually
    // lands mid-session: 2026-09-12's 33-minute session (267 questions) ran
    // to the end on duo passages at 0% clean because the 12th duo row -- the
    // one that would have demoted it -- arrived after the level was last
    // read. A level the player is failing must not hold for the rest of the
    // sitting. Announced by nothing but the change in what is asked.
    const before = st.level;
    const wasShort = Boolean(st.short);
    this.polyState = this.polyLevel();
    this.polyStore.save(this.polyState);
    if (this.polyState.level === before && Boolean(this.polyState.short) !== wasShort) {
      const k = POLY_KINDS[before];
      this.shortMove = this.polyState.short
        ? `${k} passages held short: ${LEVEL_NAMES[before]} under ${Math.round(POLY.shortNote * 100)}% of notes; growing again at ${Math.round(POLY.shortUntil * 100)}%`
        : `${k} passages free to grow again: back to ${Math.round(POLY.shortUntil * 100)}% of notes`;
    }
    // The level changes NOW -- everything downstream of this question sees it
    // -- but the LINE waits for the passage verdict. Printed before it, a
    // demotion reads as though the passage that just went clean had caused
    // it; the twelfth duo row is what caused it, whatever that row said.
    if (this.polyState.level !== before) this.polyMove = before;
  }

  /**
   * Say that the polyphony level moved, once the verdict it followed is out.
   * Log only: no cue, no sound. The change in what is asked IS the signal.
   */
  flushPolyMove() {
    if (this.shortMove) {
      this.log(`  ${this.shortMove}`);
      this.shortMove = null;
    }
    if (this.polyMove === null || this.polyMove === undefined) return;
    const from = this.polyMove;
    const to = this.polyState.level;
    this.polyMove = null;
    this.log(`  polyphony level ${to > from ? 'up' : 'down'} to ${to} (${LEVEL_NAMES[to]})`);
  }

  // --- session -------------------------------------------------------------

  startSession(anchor) {
    const { lo, hi } = this.range.current;
    this.lo = Math.min(lo, anchor);
    this.hi = Math.max(hi, anchor);
    this.rangeDirty = false;
    const carry = this.carryStore.load();
    const resumed = carry && Date.now() - carry.endedAt < CARRY_MS ? carry : null;
    this.intervalBpm = Math.min(INTERVAL_TEMPO.max, Math.max(INTERVAL_TEMPO.min, resumed?.intervalBpm ?? INTERVAL_TEMPO.min));
    this.tempoRun = 0;
    this.engine = this.makeEngine(this.lo, this.hi, FLUENT_NORM_MS, 'engine');
    this.engine.startSession({ questionInSession: resumed?.questionInSession ?? 0 });
    this.harmonic = this.makeEngine(this.lo, this.hi, FLUENT_NORM_MS, 'harmonic');
    this.harmonic.startSession({ questionInSession: resumed?.questionInSession ?? 0 });
    this.wireEngines();
    // THE REFLEX RECORDS START FROM HISTORY (2026-10-23, once per profile):
    // every plain answer on record replayed into the new `reflex` field (and
    // the melodic compounds into records of their own), so a secure interval
    // leaves the plain slot from the first question rather than after five
    // more right answers it has already given. acc and n are not touched.
    this.db.runOnce('reflex-seed-2026-10-23', () => {
      const m = this.engine.seedReflex(this.db.plainMelodicHistory(WIDE.reflexBeats));
      const h = this.harmonic.seedReflex(this.db.plainDyadHistory(WIDE.reflexBeats));
      this.log(`  reflex records seeded from history: ${m.simple} plain intervals, ${m.compound} compound, ${h.simple} dyads`);
    });
    // THE CHORD LADDER STARTS FROM HISTORY (2026-10-27, once per profile; CHORD_LADDER).
    this.db.runOnce('chord-ladder-seed-2026-10-27', () => {
      const st = this.seedChordLadder(this.db.chordLadderHistory(WIDE.reflexBeats, CHORD_LADDER.window, CHORD_LADDER.spanWindow));
      const read = (w) => (w.length ? `${w.reduce((t, x) => t + x, 0)}/${w.length}` : '-');
      const spans = Object.entries(st.spans).map(([w, xs]) => `${w}: ${read(xs)}${this.spanMastered(st, Number(w)) ? '*' : ''}`).join(', ');
      this.log(`  chord ladder seeded from history (right and quick; * = mastered): dyads ${spans}; triads ${read(st.windows.triad)}, seventh chords ${read(st.windows.seventh)}${st.sevenths ? ' (earned)' : ''}; shapes open: ${st.open.length ? st.open.map((k) => CHORD_NAMES[k]).join(', ') : 'none'}; wide two-note chords open: ${this.wideOpenSizes().join(', ')}`);
    });
    // THE CONTEXT RUNGS START FROM HISTORY (2026-12-04, once per profile).
    this.melodicRungs = new RungBook(this.db.kv('melodicRungs'));
    this.spanRungs = new RungBook(this.db.kv('dyadSpanRungs'));
    this.afterDyad = new RungBook(this.db.kv('afterDyad'));
    // A melodic rung 2 from the gestures: where a gesture's first note was
    // right, its second note's signed interval at rung 2 (the chain's rule;
    // quick = started within WIDE.reflexBeats and the step in time).
    this.db.runOnce('melodic-rungs-seed-2026-12-04', () => {
      const rows = this.db.gestureRungHistory(WIDE.reflexBeats);
      this.melodicRungs.replay(rows.map((r) => ({ rung: 2, key: r.interval > 0 ? `+${r.interval}` : `${r.interval}`, right: r.right, quick: r.quick, ts: r.ts })));
      const sec = Object.keys(this.melodicRungs.state[2] || {}).filter((kk) => this.melodicRungs.secure(2, kk));
      this.log(`  lines seeded from ${rows.length} gestures: secure as the second note of a line: ${sec.length ? sec.join(', ') : 'none'}`);
    });
    // EVERY NOTE COUNTS (2026-12-05): the melodic rungs rebuilt from scratch
    // under the new rule -- the gestures' second notes as before (a gesture's
    // first note was the hard pool's target, not a secure interval in a
    // line, so it stays out), then every interval chain, every note by
    // position (chainRungAt), oldest first.
    // Re-run 2026-12-07 with quick read from the call's last note (tempoQuick).
    this.db.runOnce('melodic-rungs-reseed-2026-12-07', () => {
      const g = this.db.gestureRungHistory(WIDE.reflexBeats).map((r) => ({ rung: 2, key: r.interval > 0 ? `+${r.interval}` : `${r.interval}`, right: r.right, quick: r.quick, ts: r.ts }));
      const c = this.db.chainRungHistory(WIDE.reflexBeats).map((r) => ({ rung: chainRungAt(r.position), key: r.interval > 0 ? `+${r.interval}` : `${r.interval}`, right: r.right, quick: r.quick, ts: r.ts }));
      this.melodicRungs.state = {};
      this.melodicRungs.replay([...g, ...c].sort((x, y) => x.ts - y.ts));
      const sec = (r) => Object.keys(this.melodicRungs.state[r] || {}).filter((kk) => this.melodicRungs.secure(r, kk));
      this.log(`  lines re-scored, every note by its place (${g.length} gestures, ${c.length} chain notes): secure in a line: ${sec(2).join(', ') || 'none'}; as a third note: ${sec(3).join(', ') || 'none'}`);
    });
    // Each dyad span's rungs from the sonorities table, as live (DYAD_SPAN_RUNGS).
    this.db.runOnce('dyad-span-rungs-seed-2026-12-04', () => {
      const rows = this.db.dyadSpanRungHistory(WIDE.reflexBeats);
      this.spanRungs.replay(rows.map((r) => ({ rung: r.rung, key: String(r.span), right: r.right, quick: r.quick, ts: r.ts })));
      const at = (r) => { const xs = []; for (let w = 1; w <= 12; w += 1) if (this.spanWorkingRung(w) === r) xs.push(intervalName(w)); return xs.length ? xs.join(' ') : '-'; };
      this.log(`  two-note chords seeded from ${rows.length} dyads, each size at its own rung: rung 1 ${at(1)}; rung 2 ${at(2)}; rung 3 ${at(3)}; secure at all three ${at(4)}`);
    });
    // AFTER A TWO-NOTE CHORD from history (2026-12-07, AFTER_DYAD_KINDS): every
    // first-attempt first note of a plain interval or a line whose previous
    // question in the session was a dyad/chord, oldest first, quick by each
    // kind's live rule (Db.afterDyadHistory).
    this.db.runOnce('after-dyad-seed-2026-12-07', () => {
      const rows = this.db.afterDyadHistory(WIDE.reflexBeats);
      this.afterDyad.replay(rows.map((r) => ({ rung: AFTER_DYAD_RUNG, key: signed(r.interval), right: r.right, quick: r.quick, ts: r.ts })));
      const sec = Object.keys(this.afterDyad.state[AFTER_DYAD_RUNG] || {}).filter((kk) => this.afterDyad.secure(AFTER_DYAD_RUNG, kk));
      this.log(`  after a two-note chord seeded from ${rows.length} first notes: secure ${sec.length ? sec.sort((x, y) => Number(x) - Number(y)).join(' ') : 'none'}`);
    });
    // DROP A RUNG from the records as they stand (2026-12-12, DROP): every
    // context whose working-rung record already meets the trigger.
    this.db.runOnce('rung-drops-seed-2026-12-12', () => {
      const out = this.seedDrops();
      this.log(`  rung drops seeded: ${out.length ? out.join('; ') : 'nothing meets the trigger'}`);
    });
    this.polyState = this.polyLevel();
    this.polyStore.save(this.polyState);
    this.polyMove = null; // a pending level-change line, flushed after the verdict
    this.floorSec = this.sessionFloor();
    // The lead-in only carries the anchor to the first downbeat; every
    // question sets its own tempo in beginQuestion().
    this.bpm = this.bpmOverride ?? LEAD_IN_BPM;
    this.beat = 60 / this.bpm;
    this.toleranceMs = toleranceMsFor(this.bpm);
    this.sessionId = this.db.newSession({ bpm: this.bpm, anchor });
    this.questions = 0;
    this.plainQuestions = resumed?.plainQuestions ?? 0; // where the sitting is in the dyad/melodic pattern (POLY.dyadSlots)
    this.echoEmpty = 0; // windows in a row the player left silent
    this.passagesDone = 0;
    this.streak = 0; // clean answers in a row: reported beside a passage's verdict, nothing reads it now
    // Element questions since the last first-asked passage (CADENCE): carried
    // with the sitting, so a burst does not buy a passage by starting over.
    this.elements = resumed?.elements ?? 0;
    this.round = null;
    // The unlock's interval half: the last ROUND.reflexN plain intervals, oldest first.
    this.reflex = this.db.recentPlain(ROUND.reflexN).reverse()
      .map((r) => Boolean(r.correct) && r.behind !== null && r.behind <= ROUND.reflexBeats);
    this.remediationQueue = resumed?.remediationQueue ?? [];
    this.recovery = null; // { a, t, chord, step } -- the walk out of a harmonic miss
    // The corrective loop and the variants carry as ids + placement, re-placed
    // from the bank (a phrase object through JSON would be a detached copy).
    // A window belongs to the passage that just happened; neither it nor its
    // correction survives the end of a session.
    this.window = null; // { missed, clean, question, phraseId, sec, bpm, pressed }
    this.correction = null; // { notes, bpm }
    // The walk out of a deep miss (REWORK): { items: [{ iv, from, to }], i,
    // step, used (pitch classes started from), reanchored, reanchorTo,
    // phraseId }. Never
    // carried, like the window: a burst resumed later starts clean, and a
    // carry written by an older version (which never held a chain either) has
    // no field this reads.
    this.rework = null;
    this.reanchor = null; // { target, forRetry, forRework, served } -- transient, like the window
    this.placing = null; // { kind, picked, suffix, target, dyad } -- the passage waiting behind its placing question
    this.retry = resumed?.retry ? this.replace(resumed.retry) : null; // { id, kind, tries, score, placed }
    if (this.retry?.kind === 'mono' && !this.monoPassagesOn()) this.retry = null;
    this.variantQueue = (resumed?.variantQueue ?? []).map((v) => this.replace(v)).filter(Boolean);
    // A resumed sitting re-opens its block rather than carrying one: the
    // prime is a call, and a call starts on the note under the hand, so the
    // key has to be chosen from wherever the player has just sat down.
    this.block = null; // { key, asked, n }
    this.priming = null; // { key, tonic, set, left, step, total, lastIv } while the key is being walked
    this.blockN = resumed?.block?.n ?? 0;
    this.askedThisSession = new Set(resumed?.asked ?? []);
    this.anchor = anchor;
    this.prevAnchor = null;
    // THE NOTE A SITTING STARTS ON IS HOME (2026-11-10, Caleb: "I'd like to use
    // my left hand mostly, but it's so far up the board it's not feasible").
    // The walk centred on the keyboard's middle (E4 on 88 keys) and drifted
    // into the right hand's register; now every pull toward the middle --
    // engine.centerPull, dyads and chords building down, a gesture's step --
    // pulls toward this note instead. Start low and the left hand keeps the
    // sitting. The stage window (stage.js) still bounds everything.
    // HOME CARRIES WITH THE WRAP CLOCK (2026-11-13, Caleb): a session restarted
    // on the session-over clicks (the 4-beat end, before duos) keeps the
    // sitting's home. It used to take the note he happened to be on, so one
    // low ending re-homed the rest of the sitting there (11-13 22:02: F3 ->
    // C#2 -> F#2 -> F1, ten minutes at the bottom). New home only when the
    // profile opens or the clock itself ended the session (`clockCarry`).
    const keepHome = this.clockCarry != null && this.home != null;
    if (!keepHome) this.home = anchor;
    this.engine.setHome(this.idx(this.home));
    this.harmonic.setHome(this.idx(this.home));
    // TWO ANCHORS, after a dyad in which both notes were struck: [lower,
    // upper], what he PLAYED (the hand is where the hand is). Null after any
    // single-line answer -- the anchor is a monophonic idea and collapses to
    // the top note as it always did. Read by the two-hand rung and by a duo
    // passage's first group (each voice from its own hand).
    this.hands = null;
    this.chordNotes = null; // every note of the dyad/chord just answered, asked or struck: the next single note is none of them (crossGate)
    this.chainDyad = false; // serve a two-hand dyad next, off the hands just set
    this.warmupSet = null; // WARMUP: { pcs, uncovered } while a tiered key walk builds a question
    this.lastChainLine = null; // the last chain's intervals, never served twice running (buildChain)
    this.lineTargets = resumed?.lineTargets ?? []; // the sizes of the last CHAIN.wait lines' targets, newest first (chainQuestion)
    this.bounces = 0; // plain questions in a row that returned to the note before (NO PING-PONG)
    this.afterSonority = false; // the question just served was a dyad/chord (AFTER_DYAD_KINDS): set in beginQuestion
    this.prevSonority = null; // { question, spanExpected, spanPlayed } -- so a resolution reads as one
    this.lastInputAt = performance.now();
    this.lastPlayedAt = this.audio.now;
    // THE WRAP CLOCK RUNS UNTIL THE PROFILE CLOSES (2026-11-13, Caleb). A
    // note on the session-over clicks keeps the profile open and starts a new
    // session, which used to restart the 20 minutes (11-11 16.8 min + 20.2,
    // 11-12 17.8 + 1.5). A Drill lives exactly as long as its open profile
    // (main.js openProfile), so `clockCarry` cannot outlive a close. A session
    // the clock itself ended starts a fresh 20 if he plays on.
    this.sessionStartedAt = this.clockCarry ?? performance.now();
    const clockMin = this.clockCarry ? (performance.now() - this.clockCarry) / 60e3 : 0;
    this.clockCarry = null;
    this.syncClock(1);
    this.state = 'QUESTION';
    const level = this.polyState.level;
    const dyads = this.dyadsOpen();
    this.log(`session started${resumed ? ' (resuming the sitting)' : ''}: anchor ${name(anchor)}, range ${this.lo}..${this.hi}, tempo per excerpt (shortest note ${Math.round(this.floorSec * 1000)}ms)${this.intervalTempoOn() ? `, interval pulse ${this.intervalBpm} bpm` : ''}, tiers ${this.engine.state.tiersUnlocked}${this.engine.state.compoundTiers ? ` (+${this.engine.state.compoundTiers} compound)` : ''}${dyads ? `/${this.harmonic.state.tiersUnlocked} harmonic` : ''}, ${dyads ? `dyads and ${this.openChordShapes().length || 'no'} chord shape${this.openChordShapes().length === 1 ? '' : 's'}, ` : ''}passages ${LEVEL_NAMES[level]}${this.polyState.short ? ' (held short)' : ''}, stage ${this.stage.current}${this.block ? `, key ${keyName(this.block.key)}` : ''}${clockMin ? `, clock continues at ${clockMin.toFixed(1)} min` : ''}${keepHome ? `, home stays ${name(this.home)}` : ''}`);
    this.passageN = null;
    this.noteCadence();

    // The anchor rings for a beat, then the grid starts on an accented downbeat.
    this.nextBarAt = this.audio.now + this.beat;
    this.scheduledUntil = this.nextBarAt;
    this.meter = 4;
    this.barPhase = 0;
    this.answered = false;
    this.nextQ = this.makeQuestion();
    this.beginQuestion();
    this.ticker = setInterval(() => this.tick(), TICK_MS);
  }

  endSession(reason, { silent = false } = {}) {
    clearInterval(this.ticker);
    this.ticker = null;
    this.clockCarry = this.sessionStartedAt; // WRAP clears it: see startSession
    this.db.endSession(this.sessionId, { questions: this.questions, passages: this.passagesDone });
    // What a burst a few minutes from now picks up again.
    const slim = (x) => x && { ...x, placed: x.placed && { id: x.placed.phrase.id, kind: x.placed.phrase.kind, shift: x.placed.shift, key: x.placed.key ?? null, octave: x.placed.octave } };
    this.carryStore.save({
      endedAt: Date.now(),
      questionInSession: this.engine.questionInSession,
      block: this.block ? { key: this.block.key, asked: this.block.asked, n: this.blockN } : null,
      retry: slim(this.retry),
      variantQueue: this.variantQueue.map(slim),
      remediationQueue: this.remediationQueue,
      asked: [...this.askedThisSession],
      elements: this.elements,
      intervalBpm: this.intervalBpm,
      lineTargets: this.lineTargets,
      plainQuestions: this.plainQuestions,
    });
    if (!silent) this.audio.sessionOver();
    // a key still "down" now is one whose release never came: say which, and
    // start the next sitting without it
    if (this.keysDown.size) this.log(`  keys still down at the end (release never arrived): ${[...this.keysDown].join(' ')}`);
    this.keysDown.clear();
    this.state = 'IDLE';
    this.log(`session over (${reason}): ${this.questions} questions, ${this.passagesDone} passages. Play a note to start again.`);
    this.onSessionEnd?.();
  }

  stop({ silent = false } = {}) {
    if (this.state !== 'IDLE') this.endSession('stopped', { silent });
  }

  // --- question selection --------------------------------------------------

  idx(midi) {
    return midi - this.lo;
  }

  /** The keyboard window questions live in (a stage below exact stays near the middle). */
  get win() {
    return this.stage.window(this.lo, this.hi, this.home ?? null);
  }

  /** Rebuild a carried retry/variant's placement from the bank; null if the phrase is gone or no longer fits. */
  replace(x) {
    if (!x?.placed) return null;
    const bank = x.placed.kind === 'mono' ? this.phrases : this.poly;
    const phrase = bank?.byId.get(x.placed.id);
    if (!phrase) return null;
    const placed = bank.place(phrase, x.placed.shift, this.anchor, x.placed.key ?? null);
    if (!this.fits(placed)) return null;
    // Placed on the anchor (nothing fit the key), its free pivot must still be
    // the note under the hand; on another note it would be ungraded yet fatal.
    if (!placed.key && placed.notes[phrase.pivot][0] !== this.anchor) return null;
    return { ...x, placed };
  }

  fits(placed) {
    if (!placed.notes.every((n) => n[0] >= this.lo && n[0] <= this.hi)) return false;
    // AT THE ENTRY LEVEL, ON THE WHITE KEYS. A passage or variant is placed
    // in the block key when one fits and ON THE ANCHOR when none does, and
    // that fallback -- plus the variant's own anchor/mode-swap fallbacks --
    // is how a beginner's C major block ends up serving him an F# major
    // transposition. There is no shortage of C major excerpts; drop the ones
    // that leave it rather than bending the level to fit a phrase.
    return !this.entryLevel() || !this.block
      || placed.notes.every((n) => diatonicIn(n[0], this.block.key));
  }

  /**
   * Where in the stage's keyboard window this note would sit. A pure
   * calculation now: the caller asks the player to MOVE here (reanchorQuestion)
   * rather than moving the anchor out from under him, so nothing is logged --
   * the re-anchor question is its own record.
   */
  clampAnchor(midi) {
    const w = this.win;
    if (midi >= w.lo && midi <= w.hi) return midi;
    let back = Math.max(w.lo + 3, Math.min(w.hi - 3, midi));
    // The window's edge is an arbitrary pitch, so at the entry level walking
    // him back to it can land on a black key -- the one note the level is
    // supposed not to contain. Take the nearest note of the key instead.
    if (this.entryLevel() && this.block) {
      for (let d = 0; d <= 6; d += 1) {
        const up = back + d;
        const down = back - d;
        if (up <= w.hi && diatonicIn(up, this.block.key)) { back = up; break; }
        if (down >= w.lo && diatonicIn(down, this.block.key)) { back = down; break; }
      }
    }
    return back;
  }

  /**
   * PUT THE HAND WHERE THE NEXT CALL STARTS. Two notes: the note he is
   * already on, SOUNDED and free, then the note the next call needs, a beat
   * later, graded. Nothing is played that he is not asked to play back.
   *
   * This is the ONLY call in the program whose first note sounds before a
   * graded one (a dyad's two notes are simultaneous; an interval's and an
   * interval chain's anchor is silent at every stage; a passage is four notes at
   * minimum). That makes it legible as "corrections are done, we are about
   * to try again" without a cue, which is Caleb's design and the reason for
   * the unison -- and since 2026-09-21 the signal is distinctive for every
   * player, not just the ones at the top of the ladder.
   *
   * NAVIGATION, NOT EVIDENCE (`navigation`): he is handed the target by ear
   * and asked to match it, and it fires most often on the phrases he is
   * failing, so scoring it would bias the ladder in exactly the wrong
   * direction. gradeNote skips the engines for it, and it is not an
   * `isolatedKind`, so the stage never sees it either.
   */
  reanchorQuestion(target) {
    return {
      kind: 'reanchor',
      navigation: true,
      optionalAnchor: true,
      notes: [
        { midi: this.anchor, b: 0, dur: 1, voice: 0, free: true },
        { midi: target, b: 1, dur: 1, voice: 0 },
      ],
      meter: 4,
      label: `re-anchor: ${name(this.anchor)} -> ? (${signed(target - this.anchor)})`,
    };
  }

  /** Notes are { midi, b, dur, voice, free, silent }. */
  intervalQuestion(kind, target) {
    const iv = target - this.anchor;
    // A COMPOUND is its own skill (engine.js COMPOUND_WIDTHS): an answer an
    // octave off is wrong, recorded as `height_err` for the reading only.
    // Isolated asks only: a placing or a recovery step that happens to span
    // more than an octave is not a compound question.
    const compound = Math.abs(iv) > 12 && ['interval', 'discrimination', 'remediation', 'rework'].includes(kind);
    const label = compound ? `${signed(iv)}, compound` : signed(iv);
    return {
      kind,
      compound,
      optionalAnchor: true, // a wrong first note is a wrong target, never a wrong anchor
      // The anchor is the note you just played, so the call sounds only the
      // target, on the downbeat. The anchor stays in the question, a beat
      // before it: the target's melodic context for grading and the free note
      // you may echo or skip when you answer. IT IS NEVER SOUNDED, at any
      // stage or tier (2026-09-21) -- see the header note.
      notes: [{ midi: this.anchor, b: -1, dur: 1, voice: 0, free: true, silent: true }, { midi: target, b: 0, dur: 1, voice: 0 }],
      meter: 4,
      label: `${kind === 'interval' ? '' : `${kind}: `}${name(this.anchor)} -> ? (${label})`,
    };
  }

  /**
   * THE INTERVAL CHAIN (Caleb, 2026-12-04; CHAIN, kv `melodicRungs`): a line
   * of two or three notes from the silent anchor, every interval in it
   * already secure on its own, so the one thing asked is the CONTEXT. The
   * line has the chain's rung in notes (2 or 3); every note from the second
   * on is scored at its position's rung (scoreChain). Shaped like the gesture it replaces:
   * silent free anchor a beat before, `optionalAnchor`, one note per beat.
   *
   * THE TARGET FIRST: each rung-1-secure d is a candidate at its WORKING
   * RUNG (2 unless secure at 2, else 3), weight 1; secure at 3 too -> rung 3
   * at RUNG_UPKEEP. Never a rung below the working one (2026-12-04).
   * Then the earlier notes are built from rung-1-secure intervals around it.
   * A drawn (d, r) that cannot be built from here is dropped and the next
   * drawn, so one awkward anchor does not cost the slot. A size that was a
   * recent line's target waits (CHAIN.wait, 2026-12-16); when nothing else can
   * be built it is let back in, the longest-waiting first. Nothing at all ->
   * null, and the plain slot serves the question it would have.
   *
   * WHAT A NOTE MAY BE: every interval secure at rung 1 and OPEN (the simple
   * ladder, or an open compound -- a compound is its own record here too, as
   * on the compound ladder, so "+19" is not "+7"); every note on the keyboard
   * and inside the stage window; at the entry level every note in the block
   * key (as dyadNoteOk); the first note also passes crossGate after a
   * two-note chord. MUSICALITY, as weights: each diatonic note DIATONIC_LEAN;
   * after a leap (|iv| >= CHAIN.leap, the move INTO the anchor included) the
   * next note going the same way CHAIN.sameWayAfterLeap; and the engine's
   * centre pull on where the line ends, so chains do not walk the hand off.
   */
  chainQuestion() {
    const k = this.block?.key ?? null;
    const secure = this.lineIntervals();
    if (secure.length === 0) return null;
    const keyOf = (d) => (d > 0 ? `+${d}` : `${d}`);
    const cands = [];
    for (const d of secure) {
      const r = this.lineWorkingRung(keyOf(d)); // a drop from 3 asks it at 2 (DROP)
      cands.push({ d, r, w: r === 3 && this.melodicRungs.secure(3, keyOf(d)) ? RUNG_UPKEEP : 1 });
    }
    // The sizes still waiting (CHAIN.wait), newest first; read only -- the
    // warm-up calls this several times for one question.
    const waiting = this.lineTargets.slice(0, Math.min(CHAIN.wait, new Set(secure.map(Math.abs)).size - 1));
    let held = waiting.length;
    while (cands.length > 0) {
      const free = cands.filter((c) => !waiting.slice(0, held).includes(Math.abs(c.d)));
      if (free.length === 0) { held -= 1; continue; } // nothing outside the wait: the oldest comes back first
      const pick = this.pickWeighted(free);
      const line = this.buildChain(pick.d, pick.r, secure, this.lastChainLine);
      if (line) {
        const a = this.anchor;
        const notes = [{ midi: a, b: -1, dur: 1, voice: 0, free: true, silent: true }, ...line.map((m, i) => ({ midi: m, b: i, dur: 1, voice: 0 }))];
        const ivs = line.map((m, i) => m - (i === 0 ? a : line[i - 1]));
        return {
          kind: 'interval chain',
          chain: { rung: pick.r, interval: pick.d, key: keyOf(pick.d), line: ivs.join(',') },
          optionalAnchor: true,
          notes,
          meter: 4,
          label: `chain, rung ${pick.r}: ${name(a)} -> ${line.map(() => '?').join(' ')} (${ivs.map(signed).join(', ')}; scored ${signed(pick.d)}${waiting.includes(Math.abs(pick.d)) ? ', early: nothing else fits' : ''})${k ? ` in ${keyName(k)}` : ''}`,
        };
      }
      cands.splice(cands.indexOf(pick), 1);
    }
    return null;
  }

  /** Every interval secure on its own: the open simple widths (secureDepartures) and the open compounds secure on their own compound record. What a line, and the note after a two-note chord, is built from. */
  secureAlone() {
    const e = this.engine;
    const secure = [...this.secureDepartures()];
    for (const c of e.openCompounds()) if (e.isSecure(c)) secure.push(c);
    return secure;
  }

  /** What a line is built from: secureAlone less every interval dropped from lines to the plain question (DROP). */
  lineIntervals() {
    return this.secureAlone().filter((d) => !this.melodicRungs.isDroppedTo(signed(d), 1));
  }

  /** A melodic interval's working rung in a line (CHAIN): 2 until secure at 2, then 3; a drop caps it (1 = alone, out of lines). */
  lineWorkingRung(key) {
    const r = this.melodicRungs.secure(2, key) ? 3 : 2;
    const at = this.melodicRungs.droppedTo(key);
    return at === null ? r : Math.min(r, Number(at));
  }

  /** Dropped back to the plain question from a line or from after a two-note chord (DROP): the plain slot asks it as unsecured. */
  aloneDropped(d) {
    const k = signed(d);
    return this.melodicRungs.isDroppedTo(k, 1) || this.afterDyad.isDroppedTo(k, ALONE);
  }

  /** After a line note scored at `rung`: drop the interval a rung if its working-rung record meets the trigger (DROP). */
  checkLineDrop(key, rung) {
    const w = this.lineWorkingRung(key);
    if (w < 2 || String(w) !== String(rung) || !this.secureAlone().includes(Number(key))) return;
    if (!this.melodicRungs.shouldDrop(key, w)) return;
    const rec = this.melodicRungs.drop(key, w, w - 1);
    this.log(`  dropped: ${key} back to ${w === 3 ? 'a two-note line' : 'alone'} (${LINE_RUNG_SHORT[w]} ${pct(rec.acc)})`);
  }

  /** A plain question's answer, not right after a two-note chord: the re-climb of an interval dropped back to it (DROP). */
  noteAlone(iv, right, quick) {
    const k = signed(iv);
    if (this.melodicRungs.climb(k, 1, right, quick) !== null) this.log(`  back up: ${k} in a line again`);
    if (this.afterDyad.climb(k, ALONE, right, quick) !== null) this.log(`  back up: ${k} after a two-note chord again`);
  }

  /**
   * THE DROP SEED (2026-12-12, runOnce 'rung-drops-seed-2026-12-12'): every
   * context whose current working-rung record meets the trigger is dropped
   * a rung, as a live answer would have done. Lines and after a two-note
   * chord only for intervals secure on their own (the rest are not in those
   * contexts at all). Returns one line per book for the log.
   */
  seedDrops() {
    const out = [];
    const alone = new Set(this.secureAlone().map(signed));
    const byNum = (a, b) => Number(a) - Number(b);
    const m = this.melodicRungs;
    const lines = [];
    const keys = new Set([...Object.keys(m.state[2] || {}), ...Object.keys(m.state[3] || {})]);
    for (const k of [...keys].sort(byNum)) {
      if (!alone.has(k)) continue;
      const w = this.lineWorkingRung(k);
      if (w < 2 || !m.shouldDrop(k, w)) continue;
      const rec = m.drop(k, w, w - 1);
      lines.push(`${k} ${w === 3 ? 'to a two-note line' : 'to alone'} (${LINE_RUNG_SHORT[w]} ${pct(rec.acc)}, n ${rec.n})`);
    }
    if (lines.length) out.push(`lines: ${lines.join(', ')}`);
    const dyads = [];
    for (let span = 1; span <= 12; span += 1) {
      const w = this.spanWorkingRung(span);
      if (w < 2 || w > 3 || !this.spanRungs.shouldDrop(String(span), w)) continue;
      const rec = this.spanRungs.drop(String(span), w, w - 1);
      dyads.push(`${intervalName(span)} to rung ${w - 1} (rung ${w} ${pct(rec.acc)}, n ${rec.n})`);
    }
    if (dyads.length) out.push(`two-note chords: ${dyads.join(', ')}`);
    const after = [];
    for (const k of Object.keys(this.afterDyad.state[AFTER_DYAD_RUNG] || {}).sort(byNum)) {
      if (!alone.has(k) || !this.afterDyad.shouldDrop(k, AFTER_DYAD_RUNG)) continue;
      const rec = this.afterDyad.drop(k, AFTER_DYAD_RUNG, ALONE);
      after.push(`${k} (${pct(rec.acc)}, n ${rec.n})`);
    }
    if (after.length) out.push(`after a two-note chord, to alone: ${after.join(', ')}`);
    return out;
  }

  /** The notes of a chain of `r` notes from the anchor whose last interval is `d`, the earlier ones drawn from `secure`; null if none fits. */
  buildChain(d, r, secure, avoid = null) {
    const a = this.anchor;
    const w = this.win;
    const lo = Math.max(this.lo, w.lo);
    const hi = Math.min(this.hi, w.hi);
    const k = this.block?.key ?? null;
    const entry = this.entryLevel() && k;
    const ws = this.warmupSet; // WARMUP: the block's set only
    const fits = (m) => m >= lo && m <= hi && (!entry || diatonicIn(m, k)) && (!ws || ws.pcs.has(((m % 12) + 12) % 12));
    const gate = this.crossGate(null); // after a two-note chord: the first note against the other hand too
    const into = this.prevAnchor != null && this.prevAnchor !== a ? a - this.prevAnchor : 0;
    const turn = (before, iv) => (Math.abs(before) >= CHAIN.leap && Math.sign(iv) === Math.sign(before) ? CHAIN.sameWayAfterLeap : 1);
    const lean = (m) => (k && diatonicIn(m, k) ? DIATONIC_LEAN : 1) * this.warmupCover(m);
    const cands = [];
    const walk = (notes, ivs) => {
      if (notes.length === r - 1) {
        const from = notes.length ? notes[notes.length - 1] : a;
        const last = from + d;
        if (!fits(last)) return;
        if (notes.length === 0 && gate && !gate(this.idx(last))) return;
        const all = [...notes, last];
        const steps = [...ivs, d];
        // NEVER THE SAME LINE TWICE RUNNING (2026-12-07): a new profile with
        // only +-2 secure, in a narrow window, got "+2 -2" eight lines in a
        // row. The previous chain's intervals are not a candidate; if nothing
        // else fits, this (d, r) is dropped and the slot moves on.
        if (avoid !== null && steps.join(',') === avoid) return;
        let wt = 1;
        steps.forEach((iv, i) => { wt *= turn(i === 0 ? into : steps[i - 1], iv) * lean(all[i]); });
        // EVERY NOTE COUNTS (2026-12-05), so the earlier notes lean to what
        // still needs that context too: secure at its position's rung ->
        // RUNG_UPKEEP. The last is the drawn target, chosen by need already.
        for (let i = 0; i < steps.length - 1; i += 1) if (this.melodicRungs.secure(chainRungAt(i + 1), steps[i] > 0 ? `+${steps[i]}` : `${steps[i]}`)) wt *= RUNG_UPKEEP;
        // AFTER A TWO-NOTE CHORD (2026-12-07, AFTER_DYAD_KINDS) the first
        // note is in that context as well, and leans by its need there too.
        if (this.afterSonority && this.afterDyad.secure(AFTER_DYAD_RUNG, signed(steps[0]))) wt *= RUNG_UPKEEP;
        wt *= this.engine.centerPull(this.idx(a), this.idx(last));
        cands.push({ notes: all, w: wt });
        return;
      }
      const from = notes.length ? notes[notes.length - 1] : a;
      for (const iv of secure) {
        if (Math.abs(iv) === 12) continue; // an octave only as the target, never on the way to it (CHAIN, 2026-12-16)
        const m = from + iv;
        if (!fits(m)) continue;
        if (notes.length === 0 && gate && !gate(this.idx(m))) continue;
        if (notes.length === 0 && this.afterSonority && this.afterDyad.dropped(signed(iv))) continue; // dropped from after a two-note chord (DROP)
        walk([...notes, m], [...ivs, iv]);
      }
    };
    walk([], []);
    return this.pickWeighted(cands)?.notes ?? null;
  }

  /**
   * A chain's verdict (CHAIN). EVERY NOTE COUNTS, BY CONTEXT (2026-12-05):
   * the first and second notes at rung 2, the third at rung 3 (chainRungAt),
   * each as its own interval from the note before it -- the first from the
   * silent anchor -- but only while every earlier note was right on its first
   * attempt; past the first wrong note the line he was asked to hear it in
   * never existed, so the rest is still graded right or wrong on absolute
   * pitch (gradeNote) but no rung record is touched. WHY a counted note was
   * missed (the interval, holding the line, the notes after it) is the
   * read's question, not the record's: the record asks only whether the
   * interval holds in that context, and the remedy is the same either way.
   * QUICK = the answer started within WIDE.reflexBeats of the call's LAST
   * note (tempoQuick; 2026-12-07) AND that note landed in time.
   * Passage-scope evidence for every note goes to the engine as the
   * gesture's did (gradeNote); none of this touches the tier ladder.
   */
  scoreChain(q) {
    const nodes = this.groups.flatMap((g) => g.notes).filter((x) => !x.free && !x.silent);
    const anchor = q.notes.find((x) => x.free)?.midi;
    if (nodes.length < 2 || anchor === undefined) return;
    const keyOf = (d) => (d > 0 ? `+${d}` : `${d}`);
    for (let i = 0; i < nodes.length; i += 1) {
      const rung = chainRungAt(i + 1);
      const iv = nodes[i].midi - (i === 0 ? anchor : nodes[i - 1].midi);
      const right = nodes[i].played === nodes[i].midi;
      // QUICK FROM THE CALL'S LAST NOTE (2026-12-07): `behind` counts from
      // the first call note, so on a two-note line the prompt answer reads 3
      // and "behind <= 2" was only met by starting before the call ended. A
      // new profile's +-2 sat at 99-100% right and 0.4 reflex for 56 lines
      // and rung 3 never opened. tempoQuick is the interval tempo's rule
      // (2026-11-14, the same bug in the gesture): started within
      // WIDE.reflexBeats of the call's last note.
      const quick = right && this.tempoQuick(q) && Boolean(nodes[i].inTime);
      // Right after a two-note chord the first note counts there too: one
      // answer, two contexts, two records (AFTER_DYAD_KINDS).
      if (i === 0 && q.afterDyad) this.noteAfterDyad(iv, right, quick);
      const { became, lost, climbed } = this.melodicRungs.score(rung, keyOf(iv), right, quick);
      if (became) this.log(`  lines: ${signed(iv)} secure ${CHAIN_RUNG_NAMES[rung]} (rung ${rung})${rung < 3 ? ' -- now asked as the third note' : ''}`);
      if (lost) this.log(`  lines: ${signed(iv)} no longer secure ${CHAIN_RUNG_NAMES[rung]} (rung ${rung})${rung === 2 ? ' -- back to two-note lines' : ''}`);
      if (climbed !== null) this.log(`  back up: ${signed(iv)} ${LINE_RUNG_SHORT[climbed]} again`);
      this.checkLineDrop(keyOf(iv), rung); // DROP
      if (!right) {
        if (i + 1 < nodes.length) this.log(`  (chain: ${signed(iv)} missed -- the notes after it not scored at a rung)`);
        return;
      }
    }
  }

  /**
   * THE OTHER HAND'S FIRST NOTE, asked as a dyad against the anchor before a
   * polyphonic passage is served. The pivot is placed on the anchor, so one
   * hand knows where it is; every other voice's first note was a cold
   * interval to be found while the passage was already moving -- the same
   * "a call assuming the hand is where it isn't" that the re-anchor cured for
   * mono. Caleb, on unlocking polyphony again: "There's nothing placing my
   * left hand before the example starts."
   *
   * A dyad rather than a melodic ask, because what has to be placed is two
   * hands DOWN AT ONCE; the anchor does not move (keepAnchor), since moving
   * it is exactly what would unplace the pivot.
   */
  placingQuestion(target) {
    // BOTH HANDS DOWN AT ONCE, and both count: the pivot is the common tone,
    // required and graded as a unison; the other hand's note is a departure
    // from it. It used to be free, and free is what taught him the bottom
    // note of a dyad is optional (190 of 366 dyads answered with one note).
    const a = this.anchor;
    const [lo, hi] = target < a ? [target, a] : [a, target];
    return {
      kind: 'placing',
      dyad: true,
      pair: true,
      regime: 'placing',
      placing: true,
      keepAnchor: true,
      optionalAnchor: true,
      notes: [
        { midi: lo, b: 0, dur: 1, voice: 0, from: a, unison: lo === a },
        { midi: hi, b: 0, dur: 1, voice: 1, from: a, unison: hi === a },
      ],
      meter: 4,
      label: `placing: ${name(a)} + ? (${signed(target - a)} together, keep ${name(a)}) -- the other hand's first note`,
    };
  }

  /**
   * PUT THE HAND THERE, after a missed placing. Sounded and asked back,
   * graded for no ladder (navigation): for a dyad placing, the other hand's
   * note ALONE -- the pivot is already under the other hand, so once this
   * lands both are down, and `handsAfter` records them. It used to ask both
   * together a beat later as well, which meant re-striking the note he was
   * already holding: twice on 2026-09-24 he matched the bass and was marked
   * "missed" for not striking it again, and the passage was dropped. For a
   * melodic placing, the re-anchor shape to the note the passage starts on.
   * `placing` marks it so its landing is read like the first try.
   */
  placeHandQuestion(p) {
    if (!p.dyad) {
      const q = this.reanchorQuestion(p.target);
      q.kind = 'place hand';
      q.placing = true;
      q.label = `place hand: ${name(this.anchor)} -> ${name(p.target)} -- the note the passage starts on`;
      return q;
    }
    const a = this.anchor;
    return {
      kind: 'place hand',
      navigation: true,
      placing: true,
      keepAnchor: true,
      handsAfter: [Math.min(a, p.target), Math.max(a, p.target)],
      notes: [{ midi: p.target, b: 0, dur: 1, voice: 0, from: a }],
      meter: 4,
      label: `place hand: ${name(p.target)} (keep ${name(a)}) -- the other hand's first note`,
    };
  }

  /** The note a placing dyad should put the other hand on: the lowest entry
   *  among the voices the pivot does not cover (the hand with travelling to
   *  do). Null when there is nothing to place. */
  placingTarget(picked) {
    const { phrase, notes } = picked;
    if (phrase.kind === 'mono') return null;
    const pivotVoice = notes[phrase.pivot][3] ?? 0;
    const firsts = new Map(); // voice -> [offset, midi]
    for (const [midi, off, , voice = 0] of notes) {
      const seen = firsts.get(voice);
      if (!seen || off < seen[0]) firsts.set(voice, [off, midi]);
    }
    let target = null;
    for (const [voice, [, midi]] of firsts) {
      if (voice === pivotVoice || midi === this.anchor) continue;
      if (target === null || midi < target) target = midi;
    }
    return target;
  }

  /**
   * What must be under a hand before this passage can start, and how to ask
   * for it. Two cases, and the second was missed until 2026-09-15:
   *
   *   dyad      the PIVOT hand is already home and the OTHER hand has
   *             travelling to do -- ask for them together.
   *   interval  the passage does not begin under the hand AT ALL. A variant
   *             may be shifted an octave (`picked.octave`), and then the
   *             pivot -- the one note that is supposed to be free, the note
   *             you already have -- is somewhere else entirely. Ask for it
   *             as a plain melodic interval, and the hand ends up on it,
   *             which is the whole point. (Caleb, guest mode: "The last
   *             question made me start a passage cold. My hand was not on
   *             the starting note." Mozart K332 variant, starts C#4, anchor
   *             C#3: he fumbled A#3 on the free note and was 1.6s late into
   *             a re-metered 150 bpm line.)
   *
   * Null when the passage already begins where the hand is.
   */
  placingPlan(picked) {
    // THE PIVOT FIRST, because placing it MOVES the anchor, and the other
    // hand's dyad is measured from the anchor. A duo that is both in a
    // foreign octave and two-handed therefore places in two steps: the hand
    // you have, then the hand you do not. The order also makes the chain
    // terminate -- a landed melodic placing leaves the pivot ON the anchor,
    // so it can never be asked for twice, and a dyad placing is always last.
    const pivotMidi = picked.notes[picked.phrase.pivot][0];
    if (pivotMidi !== this.anchor) return { target: pivotMidi, dyad: false };
    const other = this.placingTarget(picked);
    return other === null ? null : { target: other, dyad: true };
  }

  /** Serve a passage, putting the hand where it has to be first. */
  serveWithPlacement(kind, picked, suffix = '') {
    const plan = this.placingPlan(picked);
    if (plan === null) {
      const q = this.passageQuestion(kind, picked);
      if (suffix) q.label += suffix;
      return q;
    }
    this.placing = { kind, picked, suffix, ...plan };
    if (plan.dyad) return this.placingQuestion(plan.target);
    // A plain interval question: nothing marks it as a placement, because
    // from the player's side it is not one. The anchor moves to it the way
    // it moves after any interval, and the passage then starts under the
    // hand -- so the octave displacement in the label is no longer true.
    const q = this.intervalQuestion('placing', plan.target);
    q.placing = true;
    q.label += ' -- the note the passage starts on';
    return q;
  }

  /**
   * THE WALK OUT OF A HARMONIC MISS. A missed dyad used to queue another
   * dyad -- an "easier" inward variant off a 119-trial model -- which landed
   * at 36-41% clean whether it came first or second in a row, i.e. it was
   * never easier at all, and being handed it straight after a miss is what
   * made the drill feel like a cascade (Caleb, 2026-09-14: "I feel stressed",
   * and the data agreed).
   *
   * Instead the interval is given a chord to live in and the ear is walked
   * there one note at a time, every step a plain melodic ask -- the thing he
   * does at 62-90% while the same intervals harmonically sit at 17-38%
   * (m3 82/38, M3 79/21, m6 62/25, M6 69/17; P5 72/79 and the octave 90/71
   * need no help, which is the fusion story: perfect consonances resolve into
   * one nameable object, imperfect ones into a blur).
   *
   *   1. the note that was MISSED, alone, from wherever the hand is
   *   2. a chord tone, the biggest leap he has tiers for
   *   3. the other note of the dyad
   *   4. the dyad again -- the same two notes
   *
   * By step 4 the chord has been laid out in time rather than sounded at
   * once: "the user will be hearing a sparsely orchestrated chord by now."
   * ONE MISS ANYWHERE AND THE WHOLE THING IS DROPPED, back to the ordinary
   * drill -- no stacking failures, and the retry that never arrives is never
   * announced, so he may not know it was coming.
   */
  queueRecovery(from, missed) {
    // Only out of a dyad, chord or placing. A harmonic miss inside a PASSAGE
    // already has a corrective loop of its own (window -> correction ->
    // re-anchor -> retry) and inserting a walk into the middle of it would
    // push the retry four questions away from the miss it answers.
    if (!this.q?.dyad || this.q.recovery || this.recovery || !this.block || !this.dyadsOpen()) return;
    const chord = chordFor(this.block.key, [from % 12, missed % 12]);
    if (!chord) return; // a chromatic pair: the key has nothing to build on
    this.recovery = { a: from, t: missed, chord, step: 0 };
  }

  /** Every question in the walk carries the flag: it keeps the ladder out of
   *  it, and it stops a missed retry from spawning a second walk. */
  mark(q) {
    q.recovery = true;
    return q;
  }

  /** The chord tone to pass through: the biggest leap the ladder has opened
   *  that still leaves the other note of the dyad reachable -- and a THIRD
   *  tone of the chord, never either of the dyad's own notes in another
   *  octave. The octave of the missed note always won "biggest leap" (G4 ->
   *  G3 -> E4 for E4-G4), so the walk laid out no chord at all, only the
   *  missed note in the wrong register -- and both wrong-octave retries on
   *  record played exactly that note (E4+G3, then C4+E3; 2026-09-22/23). */
  recoveryTone() {
    const r = this.recovery;
    const widths = this.primeWidths();
    const pc = (m) => ((m % 12) + 12) % 12;
    let best = null;
    for (let midi = this.lo; midi <= this.hi; midi += 1) {
      if (midi === this.anchor || pc(midi) === pc(r.a) || pc(midi) === pc(r.t)) continue;
      if (!r.chord.includes(((midi % 12) + 12) % 12)) continue;
      const out = Math.abs(midi - this.anchor);
      const back = Math.abs(r.a - midi);
      if (!widths.has(out) || !widths.has(back)) continue;
      if (!best || out + back > best.span) best = { midi, span: out + back };
    }
    return best ? best.midi : null;
  }

  /**
   * THE SAME INTERVAL SOMEWHERE ELSE IN THE SAME KEY. The retry proves he can
   * play the two keys he has just played; it does not prove he heard
   * anything, because by then his hand has been on both. This is the trial
   * that cannot be passed from hand memory -- and keeping both notes diatonic
   * keeps it inside the harmonic field the walk just built, so the same
   * interval arrives with a different function. Prefer no approach at all
   * (his hand already works as the bass), then a bass inside the same chord,
   * then any diatonic one he can reach.
   */
  transferBass(r) {
    const iv = r.t - r.a;
    const key = this.block.key;
    const widths = this.primeWidths();
    const ok = (b) => b !== r.a && b >= this.lo && b <= this.hi
      && b + iv >= this.lo && b + iv <= this.hi
      && diatonicIn(b, key) && diatonicIn(b + iv, key);
    // A DIFFERENT DEGREE, not the same pair an octave away: the interval has
    // to arrive with a different function or the trial is the same trial.
    // Relaxed only when the key holds no other placement -- a tritone sits on
    // exactly one degree pair, and F+B after B+F is the only "elsewhere"
    // there is.
    const pc = (m) => ((m % 12) + 12) % 12;
    const fresh = (b) => pc(b) !== pc(r.a);
    const pick = (test) => {
      if (ok(this.anchor) && test(this.anchor)) return this.anchor;
      let best = null;
      for (let b = this.lo; b <= this.hi; b += 1) {
        if (!ok(b) || !test(b) || !widths.has(Math.abs(b - this.anchor))) continue;
        const d = Math.abs(b - this.anchor);
        if (!best || d < best.d) best = { b, d };
      }
      return best ? best.b : null;
    };
    return pick(fresh) ?? pick(() => true);
  }

  recoveryQuestion() {
    const r = this.recovery;
    for (;;) {
      if (r.step === 0) {
        r.step = 1;
        if (this.anchor === r.t) continue; // already there: nothing to ask
        return this.mark(this.intervalQuestion('recovery', r.t));
      }
      if (r.step === 1) {
        r.step = 2;
        const tone = this.recoveryTone();
        if (tone !== null) return this.mark(this.intervalQuestion('recovery', tone));
        continue; // no room for a pass: go straight back
      }
      if (r.step === 2) {
        r.step = 3;
        if (this.anchor === r.a) continue;
        return this.mark(this.intervalQuestion('recovery', r.a));
      }
      if (r.step === 3) {
        r.step = 4;
        // The same two notes, and the anchor is the note under his hand: the
        // walk ended on it, which is the only reason this can be the dyad
        // that was missed.
        if (this.anchor === r.a) return this.mark(this.dyadQuestion('dyad retry', r.t));
        break;
      }
      if (r.step === 4) {
        r.step = 5;
        const bass = this.transferBass(r);
        if (bass === null) break;
        r.bass = bass;
        if (this.anchor === bass) continue; // already there: no approach needed
        return this.mark(this.intervalQuestion('recovery', bass));
      }
      this.recovery = null;
      return this.anchor === r.bass ? this.mark(this.dyadQuestion('dyad transfer', r.bass + (r.t - r.a))) : null;
    }
    this.recovery = null;
    return null;
  }

  /**
   * A DYAD IS A DEPARTURE FROM THE ANCHOR (Caleb, 2026-09-20). The anchor is
   * the last note he played and it is a monophonic idea; a dyad is the moment
   * of leaving it, and BOTH notes are measured from the note being left. The
   * bottom note is no longer named for him: it used to be, and free, and the
   * named note was right 282 times in 282 -- a row, not a test -- while in
   * 190 of 366 dyads he never played it at all and was scored anyway. So the
   * "dyad" number was a melodic interval wearing a label (84% against 80%
   * for a plain interval), and the rung it claimed to be did not exist.
   *
   * Rung 1 (`containingDyad`): the dyad contains the anchor. One retrieval;
   * the common tone is REQUIRED, graded as a unison -- the first voice-leading
   * skill, a voice staying put, which is also the percept behind his worst
   * harmonic event (two voices arriving on one pitch). It is recorded as a
   * row and reported to no engine: a unison is not a width.
   * Rung 2 (`departingDyad`): neither note is the anchor. Two retrievals.
   * Rung 3 (`twohandDyad`): each hand from its own anchor, the dyad before.
   *
   * The harmonic SPAN (the dyad's own width, unfolded -- a tenth is not a
   * third; wide cold dyads were 9/9 while a melodic tenth is his weakest
   * band) is chosen by the harmonic engine's ladder, which opens at seconds
   * and thirds. The DEPARTURE distances on rungs 2 and 3 are melodic
   * intervals the melodic engine calls secure (secureDepartures, 2026-11-13;
   * they were every open width, so a rung jumped in difficulty whenever a
   * new width opened). Below DIATONIC_TIERS both notes sit in the block key.
   *
   * This one (`dyadQuestion`) is the rung-1 shape on the anchor, kept for the
   * recovery walk's retry and transfer -- easy exemplars first, then the hard
   * case, which is the walk's stated rationale.
   */
  dyadQuestion(kind, target) {
    return this.pairNotes(kind, this.anchor, this.anchor, this.anchor, target, 'departure');
  }

  /** Build a two-note question, each note framed from the anchor named for it. */
  pairNotes(kind, fromLo, fromHi, lo, hi, regime) {
    if (lo > hi) { [lo, hi] = [hi, lo]; [fromLo, fromHi] = [fromHi, fromLo]; }
    const notes = [
      { midi: lo, b: 0, dur: 1, voice: 0, from: fromLo, unison: lo === fromLo },
      { midi: hi, b: 0, dur: 1, voice: 1, from: fromHi, unison: hi === fromHi },
    ];
    const contains = notes.some((n) => n.unison);
    let label;
    if (regime === 'twohand') label = `${kind}: each hand: ${name(fromLo)} -> ? ${name(fromHi)} -> ? (${signed(lo - fromLo)}, ${signed(hi - fromHi)} together)`;
    else if (contains) label = `${kind}: ${name(fromLo)} + ? (${signed((lo === fromLo ? hi : lo) - fromLo)} together, keep ${name(fromLo)})`;
    else label = `${kind}: from ${name(fromLo)}: ? + ? (${signed(lo - fromLo)}, ${signed(hi - fromLo)} together)`;
    return { kind, dyad: true, pair: true, regime, contains, optionalAnchor: true, notes, meter: 4, label };
  }

  /** A dyad span's WORKING RUNG (DYAD_SPAN_RUNGS): the lowest of 1..3 it is not secure at; 4 = secure at all three. */
  spanWorkingRung(span) {
    let r = 1;
    while (r <= 3 && this.spanRungs.secure(r, String(span))) r += 1;
    const at = this.spanRungs.droppedTo(String(span)); // DROP caps it
    return at === null ? r : Math.min(r, Number(at));
  }

  /**
   * WHICH RUNG THE DYAD SLOT SERVES A SPAN AT (2026-12-04, DYAD_SPAN_RUNGS).
   * The harmonic ladder has already picked the span. Working rung 1 -> rung 1.
   * Anything above -> rung 2, never rung 1 again (2026-12-04, Caleb: a span
   * that slips drops a rung by itself). At working rung 3 (or secure at all
   * three) rung 2 is the setup the two-hand chain needs: rung 3 is only ever
   * served chained, after a clean departure with both hands down.
   * A wide span is its own skill (WIDE), with no rung record: rung 1, the
   * anchor in the dyad.
   */
  dyadRungFor(span) {
    if (span > 12) return 1;
    return this.spanWorkingRung(span) === 1 ? 1 : 2;
  }

  /** A span the two-hand dyad may use: secure at rung 2 and not dropped (DROP). */
  twohandSpan(w) {
    return this.spanRungs.secure(2, String(w)) && !this.spanRungs.dropped(String(w));
  }

  /** May rung 3 be asked at all: some span secure at rung 2, not dropped (each two-hand pick then checks what fits). */
  twohandOpen() {
    for (let w = 1; w <= 12; w += 1) if (this.twohandSpan(w)) return true;
    return false;
  }

  /** One plain dyad question into its span's record at its rung, and the line when that made it secure or took it away; then DROP. */
  noteSpanRung(rung, span, right, quick) {
    const k = String(span);
    const { became, lost, climbed } = this.spanRungs.score(rung, k, right, quick);
    if (became) this.log(`  dyads: ${intervalName(span)} secure ${DYAD_RUNG_NAMES[rung]} (rung ${rung})${rung < 3 ? ` -- next: ${DYAD_RUNG_NAMES[rung + 1]}` : ''}`);
    if (lost) this.log(`  dyads: ${intervalName(span)} no longer secure ${DYAD_RUNG_NAMES[rung]} (rung ${rung})`);
    if (climbed !== null) this.log(`  back up: ${intervalName(span)} two-note chords ${DYAD_RUNG_NAMES[climbed]} again`);
    const w = this.spanWorkingRung(span);
    if (w >= 2 && w <= 3 && w === rung && this.spanRungs.shouldDrop(k, w)) {
      const rec = this.spanRungs.drop(k, w, w - 1);
      this.log(`  dropped: ${intervalName(span)} two-note chords back to ${DYAD_RUNG_NAMES[w - 1]} (${DYAD_RUNG_NAMES[w]} ${pct(rec.acc)})`);
    }
  }

  /** The wide-span record (WIDE): per size, accuracy and reflex; the recent reflex run; how many sizes are open (WIDE_LADDER). */
  wideState() {
    const st = this.wideStore.load() || { sizes: {}, recent: [] };
    if (!Number.isFinite(st.open)) st.open = WIDE_LADDER.start;
    return st;
  }

  /** The compound sizes the dyad slot's wide ask may produce (WIDE_LADDER), in opening order. */
  wideOpenSizes() {
    return COMPOUND_WIDTHS.slice(0, this.wideState().open);
  }

  /** One cold wide sonority (dyad or placing): right, and right within reflexBeats. */
  noteWide(span, ok, reflex) {
    const st = this.wideState();
    const z = st.sizes[span] || { n: 0, acc: 0.5, reflex: 0 };
    z.n += 1;
    z.acc = z.acc * (1 - WIDE.alpha) + (ok ? WIDE.alpha : 0);
    z.reflex = z.reflex * (1 - WIDE.alpha) + (reflex ? WIDE.alpha : 0);
    st.sizes[span] = z;
    st.recent = [...st.recent, reflex ? 1 : 0].slice(-WIDE.window);
    // THE WIDE LADDER RATCHETS (WIDE_LADDER): the newest open size secure on
    // its own record opens the next. One per answer; never closes.
    if (st.open < COMPOUND_WIDTHS.length) {
      const newest = st.sizes[COMPOUND_WIDTHS[st.open - 1]];
      if (newest && newest.n >= WIDE_LADDER.n && newest.acc >= WIDE_LADDER.acc && newest.reflex >= WIDE_LADDER.reflex) {
        st.open += 1;
        this.log(`  wide two-note chord opened: ${COMPOUND_WIDTHS[st.open - 1]} (${st.open} of ${COMPOUND_WIDTHS.length})`);
      }
    }
    this.wideStore.save(st);
  }

  /** The chord ladder's state (CHORD_LADDER): per-span dyad windows, the triad and seventh windows, what each has seen since its last reset, sevenths earned, the shapes open at the last look. */
  chordState() {
    const st = this.chordStore.load() || {};
    const spans = {};
    const spanSince = {};
    for (let w = 1; w <= 12; w += 1) { spans[w] = st.spans?.[w] ?? []; spanSince[w] = st.spanSince?.[w] ?? spans[w].length; }
    return {
      spans,
      spanSince,
      windows: { triad: [], seventh: [], ...(st.windows || {}) },
      since: { triad: 0, seventh: 0, ...(st.since || {}) },
      sevenths: Boolean(st.sevenths),
      open: Array.isArray(st.open) ? st.open : [],
      changedAt: st.changedAt ?? null,
    };
  }

  /** The last `since` entries of a window (never slice(-0): that is the whole array). */
  static fresh(xs, since) {
    const k = Math.min(since, xs.length);
    return k > 0 ? xs.slice(-k) : [];
  }

  /** Is this simple span mastered as a dyad (CHORD_LADDER)? */
  spanMastered(st, w) {
    const xs = Drill.fresh(st.spans[w], st.spanSince[w]);
    return xs.length >= CHORD_LADDER.spanMin && xs.reduce((t, x) => t + x, 0) / xs.length >= CHORD_LADDER.open;
  }

  /** The CHORD_SHAPES that may be served now (CHORD_LADDER): every pair a mastered span; the seventh also earned by the triads. */
  openChordShapes(st = this.chordState()) {
    return CHORD_SHAPES.filter((shape) => (shape.length < 3 || st.sevenths) && shapeSpans(shape).every((w) => this.spanMastered(st, w)));
  }

  /**
   * One answer into the chord ladder (CHORD_LADDER): `which` is 'dyad' (a
   * plain dyad within an octave, `span` its size), 'triad' or 'seventh'; `ok`
   * = fully right AND started within WIDE.reflexBeats. Then at most one
   * window rule, and every shape that opened or closed is logged.
   */
  noteChordLadder(which, ok, span = null) {
    const st = this.chordState();
    if (which === 'dyad') {
      st.spans[span] = [...st.spans[span], ok ? 1 : 0].slice(-CHORD_LADDER.spanWindow);
      st.spanSince[span] += 1;
    } else {
      st.windows[which] = [...st.windows[which], ok ? 1 : 0].slice(-CHORD_LADDER.window);
      st.since[which] += 1;
    }
    const fresh = (w) => Drill.fresh(st.windows[w], st.since[w]);
    const mean = (xs) => xs.reduce((t, x) => t + x, 0) / xs.length;
    const pct = (xs) => Math.round(100 * mean(xs));
    const closes = (w) => { const xs = fresh(w); return xs.length >= CHORD_LADDER.minClose && mean(xs) < CHORD_LADDER.close; };
    // Only what is open can close: the triad rule reads triads only while a
    // triad is being served (and its window restarts when one opens, below).
    const triadsOpen = (keys) => keys.some((k) => k.split(',').length === 2);
    const triadsWereOpen = triadsOpen(st.open);
    if (st.sevenths && closes('seventh')) {
      this.log(`  chords: seventh chords closed (${pct(fresh('seventh'))}% over the last ${fresh('seventh').length})`);
      st.sevenths = false;
      st.since = { triad: 0, seventh: 0 }; // re-earning them takes a fresh window of triads
      st.changedAt = Date.now();
    } else if (triadsWereOpen && closes('triad')) {
      this.log(`  chords: triads closed (${pct(fresh('triad'))}% over the last ${fresh('triad').length}) -- every two-note size to be mastered again`);
      st.sevenths = false;
      st.since = { triad: 0, seventh: 0 };
      for (let w = 1; w <= 12; w += 1) st.spanSince[w] = 0;
      st.changedAt = Date.now();
    } else if (!st.sevenths && fresh('triad').length >= CHORD_LADDER.window && mean(fresh('triad')) >= CHORD_LADDER.open) {
      this.log(`  chords: seventh chords earned (triads ${pct(fresh('triad'))}% right and quick over the last ${CHORD_LADDER.window})`);
      st.sevenths = true;
      st.since.seventh = 0;
      st.changedAt = Date.now();
    }
    const now = this.openChordShapes(st).map(String);
    // A FRESH LEVEL IS NOT JUDGED ON OLD ANSWERS: the first triad to open
    // (again) restarts the triad window's count, so the 65% rule reads only
    // triads served since.
    if (!triadsWereOpen && triadsOpen(now)) st.since.triad = 0;
    for (const shape of CHORD_SHAPES) {
      const k = String(shape);
      const spans = shapeSpans(shape);
      if (now.includes(k) && !st.open.includes(k)) this.log(`  chords: ${CHORD_NAMES[k]} opened (dyads ${spans.join(', ')} mastered)`);
      if (!now.includes(k) && st.open.includes(k)) {
        const lost = spans.filter((w) => !this.spanMastered(st, w));
        this.log(`  chords: ${CHORD_NAMES[k]} closed (${lost.length ? `dyad${lost.length > 1 ? 's' : ''} ${lost.join(', ')} no longer mastered` : 'seventh chords not earned'})`);
      }
    }
    st.open = now;
    this.chordStore.save(st);
  }

  /**
   * THE CHORD LADDER STARTS FROM HISTORY (once per profile, 2026-10-27): the
   * per-span dyad windows and the triad / seventh windows from the record,
   * the dyad entries counted as "since" (nothing has been reset yet);
   * sevenths earned when the seeded triad window is full and >= open. What is
   * open then follows from the same rule as ever (openChordShapes); the triad
   * and seventh counts then start from zero.
   */
  seedChordLadder(history) {
    const st = this.chordState();
    for (let w = 1; w <= 12; w += 1) { st.spans[w] = history.spans[w] ?? []; st.spanSince[w] = st.spans[w].length; }
    st.windows = { triad: history.triad, seventh: history.seventh };
    st.since = { triad: history.triad.length, seventh: history.seventh.length };
    const t = history.triad;
    st.sevenths = t.length >= CHORD_LADDER.window && t.reduce((a, x) => a + x, 0) / t.length >= CHORD_LADDER.open;
    st.open = this.openChordShapes(st).map(String);
    // The seeded chords decide only where he starts; what follows is judged
    // on chords played from here (the triad and seventh rules count afresh).
    st.since = { triad: 0, seventh: 0 };
    st.changedAt = null;
    this.chordStore.save(st);
    return st;
  }

  /** C: may a player who has never reached duo start it? */
  wideEntryOpen() {
    const { recent } = this.wideState();
    return recent.length >= WIDE.window && recent.reduce((t, x) => t + x, 0) / recent.length >= WIDE.entry;
  }

  /** The placing span a phrase opens on: pivot to the lowest first note of the other voices. */
  placingSpan(phrase) {
    if (this.placingSpans.has(phrase.id)) return this.placingSpans.get(phrase.id);
    const pivot = phrase.notes[phrase.pivot];
    const firsts = new Map();
    for (const n of phrase.notes) {
      const v = n[3] ?? 0;
      const seen = firsts.get(v);
      if (!seen || n[1] < seen[1]) firsts.set(v, n);
    }
    let lowest = null;
    for (const [v, n] of firsts) if (v !== (pivot[3] ?? 0) && (lowest === null || n[0] < lowest)) lowest = n[0];
    const span = lowest === null ? 0 : Math.abs(pivot[0] - lowest);
    this.placingSpans.set(phrase.id, span);
    return span;
  }

  /** Does the poly bank hold any excerpts of this kind (a trio needs a local source)? */
  polyKindAvailable(kind) {
    if (!this.polyKinds) this.polyKinds = new Set(this.poly ? this.poly.phrases.map((p) => p.kind) : []);
    return this.polyKinds.has(kind);
  }

  /** B: a poly phrase's weight by how reflexive its placing span is (and, for a trio, how separable its voices are). */
  placingLean(phrase) {
    const fused = phrase.kind === 'trio' ? 1 - TRIO_TOGETHER_PENALTY * phrase.together : 1;
    const span = this.placingSpan(phrase);
    if (span <= 12) return fused;
    const r = this.wideState().sizes[span]?.reflex ?? 0;
    return fused * (WIDE.floor + (1 - WIDE.floor) * r);
  }

  /**
   * SIGNED departure distances for rungs 2 and 3: only what the melodic engine
   * calls SECURE (2026-11-13, Caleb). They used to be every OPEN width, drawn
   * by the engine's weight -- which leans to the weakest -- so an octave or a
   * sixth joined the moment it opened. On Fs3-Gs3-As3 the rung-2 share with an
   * unsecured distance went 14% -> 39% -> 58% over 11-11..13, those scored
   * ~30%, and the rung fell (rung 3, too, from 41%). Rung 1's one note is the
   * harmonic span, already held to the chord ladder, so moving up a rung
   * added a second note AND unmastered distances at once. Now it adds only the
   * second note; an interval joins once it is secure as a single interval.
   * None fits: rung 2 falls back to rung 1, rung 3 is skipped.
   */
  secureDepartures() {
    const s = new Set();
    for (const w of TIER_WIDTHS.slice(0, this.engine.state.tiersUnlocked)) for (const d of [w, -w]) if (this.engine.isSecure(d)) s.add(d);
    return s;
  }

  /** May this note be a dyad note right now: on the keyboard, in the stage's window, and in the key while the level demands it. */
  dyadNoteOk(midi) {
    const w = this.win;
    if (midi < this.lo || midi > this.hi || midi < w.lo || midi > w.hi) return false;
    if (this.entryLevel() && this.block && !diatonicIn(midi, this.block.key)) return false;
    if (this.warmupSet && !this.warmupSet.pcs.has(((midi % 12) + 12) % 12)) return false; // WARMUP: the block's set only
    return true;
  }

  /** Diatonic notes are preferred where the level does not require them. */
  dyadLean(midi) {
    return (this.block && diatonicIn(midi, this.block.key) ? DIATONIC_LEAN : 1) * this.warmupCover(midi);
  }

  /** WARMUP: a set tone not yet heard in this block's warm-up is preferred WARMUP.cover times; 1 outside a warm-up. */
  warmupCover(midi) {
    const ws = this.warmupSet;
    if (!ws) return 1;
    const pc = ((midi % 12) + 12) % 12;
    return ws.uncovered.has(pc) ? WARMUP.cover : 1;
  }

  /**
   * WARMUP: the next question of a tiered key walk -- a chain, then a dyad,
   * alternating -- built by the ordinary slot code with every note held to
   * the block's set (`warmupSet`, read by dyadNoteOk, buildChain, dyadLean).
   * null = nothing of either kind fits inside the set from here.
   */
  tieredWarmup() {
    const p = this.priming;
    const uncovered = new Set();
    for (const d of p.left) uncovered.add((((p.tonic + d) % 12) + 12) % 12);
    if (uncovered.size === 0 || p.step >= p.total + WARMUP.extra) { this.priming = null; return this.makeQuestion(); }
    this.warmupSet = { pcs: p.pcs, uncovered };
    let q = null;
    try {
      const dyadFirst = p.turn % 2 === 1 && this.dyadsOpen();
      // EVERY WARM-UP QUESTION REACHES A SET TONE NOT YET HEARD (2026-12-07):
      // without it a new profile, whose only secure lines were +-2, walked
      // the same two notes until the cap. None that does -> null, and the
      // one-note walk finishes the set.
      const news = (q) => q && q.notes.some((n) => !n.free && !n.silent && uncovered.has(((n.midi % 12) + 12) % 12));
      const tryChain = () => {
        for (let i = 0; i < WARMUP.dyadTries; i += 1) {
          const c = this.chainQuestion();
          if (news(c)) return c;
        }
        return null;
      };
      const tryDyad = () => {
        if (!this.dyadsOpen()) return null;
        for (let i = 0; i < WARMUP.dyadTries; i += 1) {
          const d = this.dyadSlot(this.idx(this.anchor));
          if (news(d)) return d;
        }
        return null;
      };
      q = dyadFirst ? (tryDyad() ?? tryChain()) : (tryChain() ?? tryDyad());
    } finally {
      this.warmupSet = null;
    }
    if (!q) return null;
    p.turn += 1;
    p.step += 1;
    const heard = new Set(q.notes.filter((n) => !n.free && !n.silent).map((n) => ((n.midi % 12) + 12) % 12));
    p.left = p.left.filter((d) => !heard.has((((p.tonic + d) % 12) + 12) % 12));
    if (p.left.length === 0) this.priming = null;
    q.warmup = true;
    q.label = `key: ${keyName(p.key)}, ${p.set} on the rungs ${p.step}: ${q.label}`;
    return q;
  }

  pickWeighted(cands) {
    if (cands.length === 0) return null;
    const total = cands.reduce((t, c) => t + c.w, 0);
    let roll = Math.random() * total;
    for (const c of cands) { roll -= c.w; if (roll <= 0) return c; }
    return cands[cands.length - 1];
  }

  /**
   * The dyad slot: the span from the harmonic ladder, then the rung THAT SPAN
   * is working on (dyadRungFor, 2026-12-04 -- it used to be one rung for
   * every span, chosen first), then the shape. Rung 3 is never served here
   * -- it needs two hands down, so it is chained after a rung-1/2 dyad
   * (finalizeQuestion, `chainDyad`).
   */
  dyadSlot(a) {
    // The pool is simple spans, so the wider bound only admits the wide ask (DYAD_WIDE_RATE).
    const spanHi = Math.min(this.idx(this.hi), a + 24);
    if (a + 1 > spanHi) return null;
    // The wide ask may only produce an OPEN compound size (WIDE_LADDER).
    // CLOSE DYADS FIRST (2026-10-31, Caleb). Until a triad has opened (its
    // spans mastered as dyads, CHORD_LADDER), there is NO wide ask, and a
    // close span already mastered is drawn at MASTERED_SPAN_LEAN: the reps go
    // to the sizes the triads are waiting on. The harmonic engine cannot do
    // this weighting itself -- its acc reads 1.00 on every size (one-ear
    // rule), so it drew spans evenly. Since 10-27 a third of his dyads were
    // wide (m9 49% right / 31% right-and-quick, M9 38% / 8%) while the 4th
    // was 40/20 and only spans 1 and 2 were mastered.
    const ladder = this.chordState();
    const triadOpen = this.openChordShapes(ladder).some((shape) => shape.length === 2);
    // A SPAN SECURE AT ALL THREE RUNGS (DYAD_SPAN_RUNGS) is drawn at
    // RUNG_UPKEEP on top of that: it has nothing left to climb (2026-12-04).
    const lean = (t) => {
      const s = t - a;
      if (s < 1 || s > 12) return 1;
      return (this.spanMastered(ladder, s) ? MASTERED_SPAN_LEAN : 1) * (this.spanWorkingRung(s) > 3 ? RUNG_UPKEEP : 1);
    };
    const span = this.harmonic.nextTargetIndex(a, null, { bounds: { lo: a + 1, hi: spanHi }, allowWide: triadOpen, wideMax: 12, wideRate: triadOpen ? DYAD_WIDE_RATE : 0, wideSizes: this.wideOpenSizes(), lean }) - a;
    if (span <= 0) return null;
    // Nothing secure fits for the departure: rung 1, as always.
    return (this.dyadRungFor(span) === 2 ? this.departingDyad('dyad', span) : null) ?? this.containingDyad('dyad', span);
  }

  /**
   * DYADS ABOVE THE MIDDLE BUILD DOWN (2026-11-10), as chords have since
   * 10-17. The anchor after a dyad is the top note he played, so a dyad built
   * up moves the hand up by its span and one built down leaves it where it
   * was: dyads could only climb. Since 11-09 (no passages) 194 of 199 dyads
   * that moved the anchor moved it up, +4.6 semitones a dyad, ~1,500 in all,
   * against gestures' -830; sittings ran F3 -> F#4 on average, and a short one
   * on the other Mac went A1 -> C#6 in 22 questions. Above the middle of the
   * keyboard a dyad now keeps the anchor on top when that fits; below it, as
   * before (either way). `true` = the candidate does not take the hand up.
   */
  dyadStaysDown(a) {
    return a > this.homeMidi();
  }

  /** Where the walk is pulled to: the note the sitting started on (THE HOME), else the keyboard's middle. */
  homeMidi() {
    return this.home ?? (this.lo + this.hi) / 2;
  }

  /** Rung 1: the anchor and one note a span away, above or below it. */
  containingDyad(kind, span) {
    const a = this.anchor;
    let cands = [a + span, a - span].filter((m) => this.dyadNoteOk(m)).map((m) => ({ m, w: this.dyadLean(m) }));
    if (this.dyadStaysDown(a) && cands.some((c) => c.m < a)) cands = cands.filter((c) => c.m < a);
    const pick = this.pickWeighted(cands);
    if (!pick) return null;
    return this.pairNotes(kind, a, a, a, pick.m, 'departure');
  }

  /** Rung 2: two notes a span apart, neither the anchor, both departures secure (secureDepartures). */
  departingDyad(kind, span) {
    const a = this.anchor;
    const ai = this.idx(a);
    const secure = this.secureDepartures();
    const now = Date.now();
    const cands = [];
    for (const d1 of secure) {
      const d2 = d1 + span;
      if (d2 === 0 || !secure.has(d2)) continue;
      const lo = a + d1;
      const hi = a + d2;
      if (!this.dyadNoteOk(lo) || !this.dyadNoteOk(hi)) continue;
      const w = this.engine.weight(d1, ai, now, null) * this.engine.weight(d2, ai, now, null) * this.dyadLean(lo) * this.dyadLean(hi);
      cands.push({ lo, hi, w });
    }
    const stay = cands.filter((c) => c.hi <= a);
    const pick = this.pickWeighted(this.dyadStaysDown(a) && stay.length ? stay : cands);
    if (!pick) return null;
    return this.pairNotes(kind, a, a, pick.lo, pick.hi, 'departure');
  }

  /**
   * Rung 3: from two hands, each moves (or holds) to a new dyad a span apart.
   * THE SPAN IS ONE SECURE AT RUNG 2 (2026-12-04, DYAD_SPAN_RUNGS): weight 1
   * while it is not yet secure at rung 3, RUNG_UPKEEP once it is; none that
   * fits -> no rung-3 question. It used to come from the harmonic ladder like
   * every dyad's, whatever that span could do away from the anchor.
   */
  twohandDyad() {
    const [L, U] = this.hands;
    const li = this.idx(L);
    const spanHi = Math.min(this.idx(this.hi), li + 12);
    if (li + 1 > spanHi) return null;
    const spans = [];
    for (let w = 1; w <= spanHi - li; w += 1) {
      if (this.twohandSpan(w)) spans.push({ span: w, w: this.spanRungs.secure(3, String(w)) ? RUNG_UPKEEP : 1 });
    }
    // The drawn span may have no shape from these hands: try the others before giving up.
    while (spans.length > 0) {
      const pick = this.pickWeighted(spans);
      const q = this.twohandShape(L, U, pick.span);
      if (q) return q;
      spans.splice(spans.indexOf(pick), 1);
    }
    return null;
  }

  /** A rung-3 dyad `span` wide from hands L and U, each hand's move secure (secureDepartures), or null. */
  twohandShape(L, U, span) {
    const li = this.idx(L);
    const secure = this.secureDepartures();
    const now = Date.now();
    const cands = [];
    for (const dL of [0, ...secure]) {
      const lo = L + dL;
      const hi = lo + span;
      const dU = hi - U;
      if (dL === 0 && dU === 0) continue; // nothing moved: not a question
      if (dU !== 0 && !secure.has(dU)) continue; // each hand's move secure, as on rung 2
      if (!this.dyadNoteOk(lo) || !this.dyadNoteOk(hi)) continue;
      const wl = dL === 0 ? 1 : this.engine.weight(dL, li, now, null);
      const wu = dU === 0 ? 1 : this.engine.weight(dU, this.idx(U), now, null);
      cands.push({ lo, hi, w: wl * wu * this.dyadLean(lo) * this.dyadLean(hi) });
    }
    const pick = this.pickWeighted(cands);
    if (!pick) return null;
    return this.pairNotes('dyad', L, U, pick.lo, pick.hi, 'twohand');
  }

  /**
   * A chord shape built on the note under the hand, every other note graded
   * by its size from that note.
   *
   * CHORDS BUILD TOWARD THE MIDDLE (2026-10-17). A chord used to stand on the
   * anchor as its bass, always, and the anchor afterwards is the top note he
   * played -- so every chord moved the hand UP, by 6.7 semitones on average
   * (41 of 44 on the C3-G3-E4-B4 profile), and nothing moved it down as hard
   * (single intervals pull back -1.9; on a melody-only profile no placing
   * does). With the top of the range open the walk climbed from E4 to A6 in
   * two chords and stayed between G5 and A6 for 150 questions. Now, above the
   * middle of the keyboard, the note he is on is the chord's TOP and the shape
   * stacks below it: the same chord type (the shapes are fixed, McLachlan
   * 2013), the hand stays put (or comes down to the top note he did play,
   * when he does not strike the held one again), and each lower note is
   * framed from the held note the way a placing frames the other hand
   * (`harmonicRef`).
   * Below the middle it builds up, as before. Whichever way does not fit the
   * keyboard, the other is tried.
   */
  chordQuestion() {
    // THE CHORD LADDER decides the shapes (CHORD_LADDER), not the harmonic tiers.
    const open = this.openChordShapes();
    const a = this.anchor;
    const fitsUp = open.filter((s) => a + s[s.length - 1] <= this.hi);
    const fitsDown = open.filter((s) => a - s[s.length - 1] >= this.lo);
    const down = a > this.homeMidi() ? fitsDown.length > 0 : fitsUp.length === 0;
    const fits = down ? fitsDown : fitsUp;
    if (fits.length === 0) return null;
    const shape = fits[Math.floor(Math.random() * fits.length)];
    const notes = [{ midi: a, b: 0, dur: 1, voice: 0, free: true }];
    // Each voice is framed for the harmonic engine as it is graded (gradeNote),
    // at passage scope: a chord tone is heard in a chord, not probed alone.
    if (!down) {
      shape.forEach((iv, i) => notes.push({ midi: a + iv, b: 0, dur: 1, voice: i + 1 }));
      return { kind: 'chord', dyad: true, chord: true, chordTones: shape.length, optionalAnchor: true, notes, meter: 4, label: `chord: ${name(a)} + ${shape.map((iv) => `+${iv}`).join(' ')} together` };
    }
    // The held note is no longer the group's bass, so name it as its own
    // reference: its row stays "from the note he is on", as an upward chord's is.
    notes[0].harmonicRef = a;
    const bass = a - shape[shape.length - 1];
    const below = [0, ...shape.slice(0, -1)].map((iv) => bass + iv - a); // below the held note, lowest first
    below.forEach((d, i) => notes.push({ midi: a + d, b: 0, dur: 1, voice: i + 1, harmonicRef: a }));
    return { kind: 'chord', dyad: true, chord: true, chordTones: shape.length, optionalAnchor: true, notes, meter: 4, label: `chord: ${name(a)} + ${below.map((d) => signed(d)).join(' ')} together (${name(a)} on top)` };
  }

  /**
   * THE PRIME'S ONE-NOTE STEP, and the only thing that establishes the key.
   *
   * The key arrives the way everything else in this drill does: one note at a
   * time, call and response, the note under your hand and then a target. A
   * block opens on the tonic (chooseKey takes the anchor's pitch class) and
   * then walks a tonal set through two to four ordinary questions -- do, then
   * re, then mi -- until the set is covered and the key is simply there. It
   * used to arrive as the whole set at once, three to five notes in a single
   * call, which is not a thing anyone can play back and is not how any of the
   * rest of the drill works.
   *
   * EVERY STEP IS AT THE PLAYER'S LEVEL. The target is chosen from what is
   * left of the set so that the interval from where the hand actually IS is
   * one the ladder (or the stage's pool) has opened, plus steps and half
   * steps, which are always allowed: walking a scale is how a key is
   * established and it is the easiest motion there is. A beginner therefore
   * gets do-re-mi and nothing else, because the two stepwise sets are the
   * only ones open to him.
   *
   * Evidence goes in at passage scope: the set is context, not a probe.
   */
  primeQuestion() {
    const p = this.priming;
    if (p.tiered) {
      const q = this.tieredWarmup();
      if (q) return q;
      p.tiered = false; // nothing fits inside the set from here: the one-note walk finishes it
      if (p.left.length === 0) { this.priming = null; return this.makeQuestion(); }
    }
    const target = this.nextPrimeTarget();
    if (target === null) { // nothing reachable: the key is as established as it will get
      this.priming = null;
      return this.makeQuestion();
    }
    p.left = p.left.filter((d) => d !== target.degree);
    p.step += 1;
    p.lastIv = target.iv;
    if (p.left.length === 0) this.priming = null;
    const q = this.intervalQuestion('prime', target.midi);
    q.prime = true;
    q.label = `key: ${keyName(p.key)}, ${p.set} ${p.step}/${p.total}: ${name(this.anchor)} -> ? (${signed(target.iv)})`;
    return q;
  }

  /**
   * The widths a prime step may use. BELOW THE EXACT STAGE: the step and the
   * half step, and nothing else -- a beginner gets the intervals he starts
   * out with, which means the key arrives as a scale he walks up. (The rest
   * of the block still uses the stage's own pool; this is the warm-up.) At
   * the top: everything the ladder has opened, plus the two steps, which are
   * always allowed because walking a scale is how a key is established and is
   * the easiest motion there is.
   */
  primeWidths() {
    const w = new Set([1, 2]);
    if (this.stage.current !== 'exact') return w;
    for (const x of TIER_WIDTHS.slice(0, this.engine.state.tiersUnlocked)) w.add(x);
    return w;
  }

  /**
   * The next note of the walk, chosen from where the hand actually is (which
   * is where the last answer LANDED, right or wrong -- so a wrong turn never
   * leaves the next question out of reach). Each remaining degree is tried in
   * the octave above and below as well, which keeps the line inside the
   * stage's window and gives the walk somewhere to turn.
   *
   * Aesthetics, such as they are: a turn is worth more than a run, and a
   * singable distance more than a leap. A prime should sound like a small
   * tune, not like a list.
   */
  nextPrimeTarget() {
    const p = this.priming;
    const widths = this.primeWidths();
    const w = this.win;
    const lo = Math.max(this.lo, w.lo);
    const hi = Math.min(this.hi, w.hi);
    const cands = [];
    for (const degree of p.left) {
      for (const octave of [0, -12, 12]) {
        const midi = p.tonic + degree + octave;
        const iv = midi - this.anchor;
        if (midi < lo || midi > hi || iv === 0) continue;
        if (!widths.has(Math.abs(iv))) continue;
        // Shape, in three terms. A singable distance over a leap -- but the
        // leap stays possible, because catching a seventh cold is the point
        // of a seventh. A turn over a run, so the walk is a little tune and
        // not an arpeggio with the notes shuffled. And the key's own octave
        // over the far end of the keyboard, which is what stops a five-note
        // set from climbing two octaves and never coming back.
        const span = Math.abs(iv);
        let weight = span <= 2 ? 2 : span <= 5 ? 1.4 : span <= 7 ? 1 : span <= 9 ? 0.5 : 0.3;
        if (p.lastIv && Math.sign(iv) !== Math.sign(p.lastIv)) weight *= 2.2;
        weight /= 1 + Math.abs(midi - p.tonic) / 12;
        cands.push({ degree, midi, iv, weight });
      }
    }
    if (cands.length === 0) {
      // Stranded: the hand landed somewhere no remaining degree can be
      // reached from at this level. Rather than abandon the warm-up -- which
      // is what a beginner, who lands anywhere, would get every single time --
      // take a diatonic step from where he actually is. Stepwise motion
      // inside the key is the strongest key cue there is, so the walk still
      // does its job, and it can never strand again.
      const step = diatonicStep(this.anchor, p.key, (lo + hi) / 2, lo, hi);
      if (step === null) return null;
      return { degree: p.left[0], midi: step, iv: step - this.anchor };
    }
    let roll = Math.random() * cands.reduce((a, c) => a + c.weight, 0);
    for (const c of cands) {
      roll -= c.weight;
      if (roll <= 0) return c;
    }
    return cands[cands.length - 1];
  }

  /**
   * THE JUDGMENT WINDOW: no notes, no click, just the pulse stopping. What
   * the player does in the silence is collected (handleAnswer) and read when
   * it closes (closeWindow).
   */
  windowQuestion(w) {
    return {
      kind: 'window',
      window: w,
      tempo: w.bpm,
      notes: [],
      meter: 4,
      label: `judgment window: ${w.sec.toFixed(1)}s, no pulse (play the note you think you missed, or nothing)`,
    };
  }

  /**
   * THE CORRECTION: the notes you never reached, served as an ordinary call
   * at the passage's own tempo, for you to play back. Cascade notes included
   * -- a note you played in the right interval from a pitch you had already
   * lost is still a place you never got to, and "this is where you should
   * have been" is the lesson. Scored at passage scope: you were just handed
   * the pitch, so it is context, not a probe, and it queues no remediation
   * (the passage that spawned it already did).
   */
  correctionQuestion(c) {
    const notes = c.notes.map((midi, i) => ({ midi, b: i, dur: 1, voice: 0 }));
    return {
      kind: 'correction',
      correction: true,
      keepAnchor: c.anchorAfter == null,
      anchorAfter: c.anchorAfter ?? null,
      tempo: c.bpm,
      notes,
      meter: 4,
      label: `correction: ${c.notes.map(name).join(' ')} -- ${c.notes.length === 1 ? 'the note' : 'the notes'} you never reached`,
    };
  }

  /**
   * The notes as they will actually sound: re-metered when too fast to hear
   * at their own tempo, else the written rhythm with every hold capped at a
   * half note (capHolds, src/tempo.js). `secPerBeat` is the click the call
   * runs on.
   */
  served(phrase, notes) {
    const plan = remeterPlan(phrase, this.floorSec);
    if (plan) return { plan, notes: remeterNotes(notes, plan), secPerBeat: 60 / plan.bpm };
    return { plan: null, notes: capHolds(notes), secPerBeat: 60 / passageTempo(phrase, this.floorSec) };
  }

  /** Whether a phrase's call ends inside MAX_CALL_S as served this session (memoised: floorSec is fixed per session). */
  callFits(phrase) {
    if (this.callFitMemo?.floor !== this.floorSec) this.callFitMemo = { floor: this.floorSec, fits: new Map() };
    let ok = this.callFitMemo.fits.get(phrase.id);
    if (ok === undefined) {
      const { notes, secPerBeat } = this.served(phrase, phrase.notes);
      ok = callSeconds(notes, secPerBeat) <= MAX_CALL_S;
      this.callFitMemo.fits.set(phrase.id, ok);
    }
    return ok;
  }

  passageQuestion(kind, picked) {
    const { phrase, octave, key } = picked;
    // RE-METERED when the written rhythm is too fast to hear at its own
    // tempo: the shortest note becomes the beat and the long notes are capped
    // so they do not drag behind it (src/tempo.js). The pivot index still
    // points at the same note -- only offsets and lengths change.
    const { plan, notes } = this.served(phrase, picked.notes);
    const pickup = plan ? Math.round((phrase.pickup * plan.beatSec) / plan.unitSec) : phrase.pickup;
    // THE CALL STARTS ON ITS FIRST NOTE, not on the bar line before it. An
    // excerpt cut mid-bar used to be counted in from the downbeat: up to 11
    // clicks of nothing before a fugue excerpt starting late in a 12/16 bar.
    // Caleb: "The ear is not going to latch on to the meter until the excerpt
    // starts playing anyway ... being able to start playing in the middle of
    // a meter will be an emergent skill." Only the WHOLE beats go; a
    // fraction stays so the notes still sit on the clicks, and the accent
    // keeps falling where the bar lines really are (barPhase).
    const skipped = Math.floor(pickup + 1e-9);
    const meter = plan ? plan.meter : phrase.meter;
    // Placed in a key, the pivot is no longer the note under the hand: it is
    // a heard note like any other and is graded (buildGroups frames it from
    // the anchor). Placed on the anchor, it stays free. On a RETRY every
    // voice's first note was just heard: free, so a fumbled start costs
    // nothing and the correction is about the notes that were missed.
    // BUT ONLY FOR A VOICE THAT GOES ON. A voice of ONE note is not a line
    // with a start to fumble -- it is the content -- and a chorale of four
    // notes is one chord (668 of the corpus's 684), all four of them firsts:
    // the retry graded NOTHING and every one of them "nailed on try 2" with
    // zero notes asked (6 of 6 on 2026-09-24). A one-note voice stays free on
    // a retry only if a placing already put it under a hand.
    const perVoice = new Map();
    for (const [, , , voice] of notes) perVoice.set(voice, (perVoice.get(voice) ?? 0) + 1);
    const underHand = new Set([this.anchor, ...(this.hands ?? [])]);
    const seen = new Set();
    const placed = notes.map(([midi, off, dur, voice], i) => {
      const firstInVoice = !seen.has(voice);
      seen.add(voice);
      const freeOnRetry = kind === 'retry' && firstInVoice && (perVoice.get(voice) > 1 || underHand.has(midi));
      // The pivot is the note under your hand, in a key or not (PhraseBank
      // places it there): free, as it always was.
      return { midi, b: pickup - skipped + off, dur, voice, free: i === phrase.pivot || freeOnRetry };
    });
    const pivotMidi = notes[phrase.pivot][0];
    const remetered = plan ? `, re-metered (${plan.meter} per beat)` : '';
    const start = key ? `, in ${keyName(key)}` : octave === 0 ? '' : `, starts ${name(pivotMidi)} (octave ${octave > 0 ? 'above' : 'below'} anchor)`;
    const poly = phrase.kind !== 'mono';
    return {
      kind,
      notes: placed,
      meter,
      barPhase: ((skipped % meter) + meter) % meter,
      tempo: plan ? plan.bpm : undefined,
      phrase,
      octave,
      placed: picked,
      label: `${kind === 'passage' ? '' : `${kind}: `}${poly ? `${phrase.kind}: ` : ''}${phrase.composer} ${phrase.catalog} "${phrase.title}" bar ${phrase.bar}, ${phrase.meter}-beat bars, ${poly ? `${phrase.voices} voices, ` : ''}${notes.length} notes in ${phrase.key || '?'}${start}${remetered}`,
    };
  }

  /**
   * Which passage kinds this level may ask, in a random order. EVERY EARNED
   * KIND GETS AN EQUAL SHARE (2026-10-04): the level's own kind used to take
   * 60%, which assumed each rung is a harder version of the one below. It is
   * not -- chorale at its shortest is one chord (chord hearing), duo is two
   * lines (line following) -- and each kind's own length controller already
   * holds it at his edge, so no kind's accuracy says it needs more.
   */
  passageKinds() {
    const level = this.polyState.level;
    const kinds = [];
    for (let l = 0; l <= level; l += 1) {
      if (l > 0 && l < level && !this.polyKindAvailable(POLY_KINDS[l])) continue; // a rung with no source is stepped over
      if (l === 0 && !this.monoPassagesOn()) continue;
      kinds.push({ kind: POLY_KINDS[l], w: 1 });
    }
    // weighted order without replacement
    const order = [];
    const pool = kinds.slice();
    while (pool.length) {
      const total = pool.reduce((a, k) => a + k.w, 0);
      let roll = Math.random() * total;
      let i = 0;
      for (; i < pool.length - 1; i += 1) {
        roll -= pool[i].w;
        if (roll <= 0) break;
      }
      order.push(pool.splice(i, 1)[0].kind);
    }
    return order;
  }

  /** Single-line passages are served (MONO_PASSAGES_BEFORE_DUO): always, or from two voices up. */
  monoPassagesOn() {
    return MONO_PASSAGES_BEFORE_DUO || (this.polyState?.level || 0) > 0;
  }

  /** The tier ladder's ceiling on passage length for a kind. */
  lengthCeiling(kind) {
    return kind === 'mono' ? Math.min(LEN.monoMax, 3 + this.engine.state.tiersUnlocked) : 6 + 2 * this.harmonic.state.tiersUnlocked;
  }

  /** The level's own kind while its window is under POLY.shortNote (see POLY). */
  heldShort(kind) {
    return Boolean(this.polyState?.short) && kind === POLY_KINDS[this.polyState.level || 0];
  }

  /** Current passage length for a kind: the controller's value, inside its bounds. */
  passageLength(kind) {
    const st = this.len[kind] || { notes: LEN.start[kind] };
    this.len[kind] = st;
    if (this.heldShort(kind)) return LEN.min[kind];
    return Math.max(LEN.min[kind], Math.min(this.lengthCeiling(kind), st.notes));
  }

  /** One graded first attempt, of any kind, into the overall window (LEN). */
  noteGraded(correct) {
    const r = this.len.recent;
    r.push(correct ? 1 : 0);
    if (r.length > LEN.window) r.splice(0, r.length - LEN.window);
    this.len.graded += 1;
    this.lenStore.save(this.len);
  }

  /** The overall window's score, or null while it is thinner than LEN.minWindow. */
  overallScore() {
    const r = this.len.recent;
    return r.length >= LEN.minWindow ? r.reduce((t, x) => t + x, 0) / r.length : null;
  }

  /**
   * A first-asked passage of this kind has finished: move that kind's length
   * by the OVERALL score (LEN), not by whether this passage was clean.
   */
  updatePassageLength(kind) {
    const before = this.passageLength(kind); // also creates the kind's state
    const st = this.len[kind];
    if (this.heldShort(kind)) {
      // HELD SHORT: the controller restarts from the shortest length when
      // the hold lifts, so the climb back is the same gradual one as before.
      st.notes = LEN.min[kind];
      this.lenStore.save(this.len);
      return;
    }
    const score = this.overallScore();
    if (score === null) return;
    if (st.changedAt !== undefined && this.len.graded - st.changedAt < LEN.cooldown) return;
    const step = score >= LEN.up ? 1 : score < LEN.down ? -1 : 0;
    if (step === 0) return;
    st.notes = Math.max(LEN.min[kind], Math.min(this.lengthCeiling(kind), before + step));
    if (st.notes === before) return; // at a bound: nothing moved, no cooldown spent
    st.changedAt = this.len.graded;
    this.lenStore.save(this.len);
    this.log(`  ${kind} passages now up to ${st.notes} notes (overall ${Math.round(score * 100)}% of the last ${this.len.recent.length} graded)`);
  }

  /**
   * How many element questions a first-asked passage waits for (CADENCE):
   * the share of the 24 signed simple melodic intervals that are SECURE on
   * the melodic engine, open or not, mapped 0 -> 4 and all -> 1.
   */
  passageCadence() {
    let secure = 0;
    for (let w = 1; w <= 12; w += 1) for (const iv of [w, -w]) if (this.engine.isSecure(iv)) secure += 1;
    const f = secure / CADENCE.intervals;
    const n = Math.max(CADENCE.fewest, Math.min(CADENCE.most, Math.round(CADENCE.most - (CADENCE.most - CADENCE.fewest) * f)));
    return { n, secure };
  }

  /** Log the cadence at session start and whenever it moves (no sound: what is asked changes). */
  noteCadence() {
    if (!this.phrases) return;
    if (this.passageKinds().length === 0) {
      if (this.passageN !== 0) this.log('  passages: none until two voices are earned (MONO_PASSAGES_BEFORE_DUO)');
      this.passageN = 0;
      return;
    }
    const { n, secure } = this.passageCadence();
    if (n === this.passageN) return;
    const first = this.passageN === null;
    this.passageN = n;
    const since = first && this.elements ? `, ${this.elements} asked since the last` : '';
    const where = this.stage.current === 'exact' ? '' : ' -- once the exact stage is reached';
    this.log(`  passages${first ? ':' : ' now'} one per ${n} element question${n === 1 ? '' : 's'} (${secure} of ${CADENCE.intervals} intervals secure)${since}${where}`);
  }

  pickPassage() {
    for (const kind of this.passageKinds()) {
      const bank = kind === 'mono' ? this.phrases : this.poly;
      if (!bank) continue;
      const opts = {
        engine: this.engine,
        harmonic: kind === 'mono' ? null : this.harmonic,
        kind,
        maxNotes: this.passageLength(kind),
        minNotes: this.passageLength(kind) - LEN.band,
        exclude: this.askedThisSession,
        lean: kind === 'mono' ? null : (ph) => this.placingLean(ph),
        // ON THE WHITE KEYS, ONLY WHAT THE LADDER HAS OPENED. Above it a
        // locked interval is a penalty, which is right for a player with
        // eleven tiers and wrong for one with two. No fit means no passage
        // this slot, never no question: pickPassage's caller asks a plain one.
        openOnly: this.entryLevel(),
        // NO CALL PAST MAX_CALL_S (src/tempo.js): past about eight seconds he
        // loses the END of the line whatever its note count. Stays on through
        // every fallback below: a short passage is the easy end, a long call
        // is the one he cannot hold.
        fitsTime: (ph) => this.callFits(ph),
      };
      // In the block key first; on the anchor only if nothing fits the key.
      // THE BAND IS A PREFERENCE, NOT A FAMINE: when nothing in it fits the
      // key, the hand and the range, the bottom drops away rather than the
      // question. Widening down is safe -- a short passage is the easy end.
      const wide = { ...opts, minNotes: 0 };
      const picked = (this.block && bank.pick(this.anchor, this.lo, this.hi, { ...opts, key: this.block.key })) ||
        bank.pick(this.anchor, this.lo, this.hi, opts) ||
        (this.block && bank.pick(this.anchor, this.lo, this.hi, { ...wide, key: this.block.key })) ||
        bank.pick(this.anchor, this.lo, this.hi, wide);
      if (picked && this.fits(picked)) return picked;
    }
    return null;
  }

  /** The variant of a nailed passage: the block's new key, else the other mode, else a step away. */
  variantQuestion(v) {
    const bank = v.kind === 'mono' ? this.phrases : this.poly;
    const phrase = bank?.byId.get(v.id);
    if (!phrase) return null;
    let picked = null;
    let how = '';
    // A parameter of the same pattern first (Lai et al. 2000): the new key,
    // else a small transposition with the same hand shape; the other mode --
    // which changes the melody itself -- only when neither fits.
    if (this.block && phrase.tonalKey && (!v.key || v.key.tonic !== this.block.key.tonic || v.key.mode !== this.block.key.mode)) {
      picked = bank.pickInKey(v.id, this.block.key, this.anchor, this.lo, this.hi);
      // A major phrase in the relative minor block (or the reverse) is the
      // same pitch set: no transposition at all. Fall through to a real step.
      if (picked && v.placed && (((picked.shift - v.placed.shift) % 12) + 12) % 12 === 0) picked = null;
      if (picked) how = `now in ${keyName({ tonic: (((phrase.tonalKey.tonic + picked.shift) % 12) + 12) % 12, mode: phrase.tonalKey.mode })}`;
    }
    // EVERY FALLBACK IS ANCHORED TOO. These used to transpose v.placed -- the
    // placement from when he NAILED it -- by +-2/3 semitones or into the other
    // mode, which starts the call wherever his hand was THEN, not where it is
    // now. The anchor has moved since (it is wherever the last note landed),
    // so placing the phrase on the anchor IS the transposition; there is no
    // need to step off his hand to find one. Rejected when it reproduces the
    // original's pitch set, i.e. he happens to be sitting where he sat before.
    const onAnchor = () => bank.pickById(v.id, this.anchor, this.lo, this.hi);
    const isNewKey = (p) => !v.placed || (((p.shift - v.placed.shift) % 12) + 12) % 12 !== 0;
    if (!picked) {
      const cand = onAnchor();
      if (cand && isNewKey(cand)) {
        picked = cand;
        how = phrase.tonalKey
          ? `now in ${keyName({ tonic: (((phrase.tonalKey.tonic + cand.shift) % 12) + 12) % 12, mode: phrase.tonalKey.mode })}`
          : `now from ${name(this.anchor)}`;
      }
    }
    if (!picked && phrase.tonalKey) {
      // Last, because it changes the melody itself. Mode-swapping can move the
      // pivot (degrees 3, 6 and 7 shift), so re-check that the call still
      // opens on the anchor rather than assuming it.
      const cand = onAnchor();
      if (cand) {
        const sounding = { tonic: (((phrase.tonalKey.tonic + cand.shift) % 12) + 12) % 12, mode: phrase.tonalKey.mode };
        const notes = modeSwap(cand.notes, sounding);
        if (notes[phrase.pivot][0] === this.anchor && notes.every((n) => n[0] >= this.lo && n[0] <= this.hi)) {
          picked = { ...cand, notes };
          how = `in the ${phrase.tonalKey.mode === 'major' ? 'minor' : 'major'} mode`;
        }
      }
    }
    if (!picked || !this.fits(picked)) return null;
    return this.serveWithPlacement('variant', picked, ` (${how})`);
  }

  /** The drill is still on the white keys: C major, wherever the hand is. */
  entryLevel() {
    return this.engine.state.tiersUnlocked < DIATONIC_TIERS;
  }

  /**
   * A new key block opens on the note you are on: that note is the tonic, and
   * the walk through the key's set starts from it. The tonic itself is never
   * asked -- it is already under the hand.
   *
   * AT THE ENTRY LEVEL THE KEY IS C MAJOR INSTEAD, so the tonic is NOT
   * necessarily the note under the hand -- and then it is one of the notes to
   * find, which is the right lesson anyway: the beginner walks to the tonic
   * by step rather than being told he is already standing on it.
   */
  openBlock() {
    const key = chooseKey(this.anchor, this.block?.key ?? null, this.entryLevel());
    this.blockN += 1;
    this.block = { key, asked: 0, n: this.blockN };
    // Below the exact stage only the stepwise sets are open (tiers 0).
    const tiers = this.stage.current === 'exact' ? this.engine.state.tiersUnlocked : 0;
    const set = primeSet(key, { tiers });
    const tonic = nearestPc(this.anchor, key.tonic, this.lo, this.hi) ?? this.anchor;
    const onIt = tonic === this.anchor;
    const left = onIt ? set.degrees.slice(1) : set.degrees.slice(); // degree 0 is the note under the hand
    // WARMUP: the rungs walk the key once something is secure on its own.
    const tiered = this.stage.current === 'exact' && this.secureDepartures().size > 0;
    const pcs = new Set(set.degrees.map((d) => (((tonic + d) % 12) + 12) % 12));
    this.priming = { key, tonic, set: set.name, left, step: 0, total: left.length, lastIv: 0, tiered, pcs, turn: 0 };
    this.log(`key block: ${keyName(key)} -- ${set.name}, ${left.length} note${left.length === 1 ? '' : 's'} to find`);
    return this.primeQuestion();
  }

  makeQuestion() {
    const engine = this.engine;
    const dyads = this.dyadsOpen(); // masteredCount() walks every interval: ask once
    const a = this.idx(this.anchor);
    const prev = this.prevAnchor === null ? null : this.idx(this.prevAnchor);
    const top = this.stage.current === 'exact';

    // A round call already sounding is answered before anything else (roundStep).
    if (this.round?.pending != null) return this.roundCall(this.round.pending);

    // The window, then its correction, then the retry: estimate, hear, redo.
    if (this.window) {
      const w = this.window;
      this.window = null;
      return this.windowQuestion(w);
    }
    if (this.correction) {
      const c = this.correction;
      this.correction = null;
      return this.correctionQuestion(c);
    }
    // The rework stands in the correction's place and holds the floor until
    // its asks are done (REWORK; stepRework advances it), so nothing comes
    // between the asks of one walk. A re-anchor it served is read here too,
    // before the general re-anchor check below could mistake it for its own.
    if (this.rework || this.reanchor?.forRework) {
      const q = this.reworkQuestion();
      if (q) return q;
    }
    // The passage its placing dyad was served for, immediately: nothing may
    // come between the hand being placed and the call that needs it there.
    // Caleb, on the passage that followed the one he missed: "I didn't stand
    // a chance because my left hand wasn't in position." A passage he cannot
    // reach is not practice, it is a failure being recorded.
    //
    // A MISSED PLACING NO LONGER DROPS IT (2026-09-24): it PLACES THE HAND.
    // The cold attempt stays exactly as it was -- asked, graded, charged to
    // the harmonic ear -- and then the note he missed is sounded alone for
    // him to match (navigation, like the re-anchor), and the passage is
    // served. Dropping cost 11 of 23 duo passages on 09-24, nearly half the
    // session's passage slots, to a gate harder than anything his ladder had
    // opened (compound sixths; tier 4 = M3), and a miss with no answer after
    // it teaches almost nothing (Kornell, Hays & Bjork 2009; Metcalfe 2017).
    // A passage is practised whole once the hand is there (Naylor & Briggs
    // 1963). Only a missed MATCH still drops it: that one he could not reach.
    if (this.placing) {
      const p = this.placing;
      this.placing = null;
      if (!p.landed && !p.matched) {
        p.matched = true;
        this.placing = p;
        // The match IS the correction: a walk queued by the miss would land
        // after the passage, measured from a hand that has moved on.
        this.recovery = null;
        this.log(`  (placing missed: match the ${p.dyad ? 'other hand\'s note' : 'note it starts on'}, then the ${p.kind === 'retry' ? 'retry' : 'passage'})`);
        return this.placeHandQuestion(p);
      }
      if (!p.landed) {
        this.log(`  (placing missed twice: the ${p.kind === 'retry' ? 'retry' : 'passage'} is dropped -- ${p.dyad ? 'the other hand was never there' : 'the hand never got to the note it starts on'})`);
        if (p.kind === 'retry') this.retry = null; // no verdict, no try spent: as a missed re-anchor
        // A DROPPED FIRST ASKING IS A FAILED ONE (2026-09-24). It used to
        // record nothing, so a player who cannot place never filled the
        // level's window: stuck at duo, every passage dropped, never demoted.
        // BUT IT COSTS ONE NOTE, not the passage (2026-09-27): the note he
        // could not find, the other voice's first. Charging every note it
        // would have graded made one missed match weigh as much as a whole
        // passage of wrong notes, and the row never reaches the passages
        // table, so nobody could see it: three missed matches on 09-26 (two
        // a semitone off, one an octave) took him from three voices to
        // melody only while the passages he PLAYED stood at 66% and 76%.
        // A row per drop still fills the window, so a player who can never
        // place is still demoted. Not the length controller's: length did
        // not cause it.
        const ph = p.picked.phrase;
        if (p.kind === 'passage' && ph.kind !== 'mono') {
          this.poly.record(ph.id, false);
          this.recordPolyOutcome(ph.kind, false, 0, 1);
          this.flushPolyMove();
        }
      } else if (this.fits(p.picked)) {
        // A melodic placing MOVED the anchor onto the pivot, so the passage
        // now begins under the hand and the octave in the label is stale.
        // It may also have left a second hand still to place: ask again.
        if (!p.dyad) return this.serveWithPlacement(p.kind, { ...p.picked, octave: 0 }, p.suffix);
        const q = this.passageQuestion(p.kind, p.picked);
        if (p.suffix) q.label += p.suffix;
        return q;
      }
    }
    // THE TWO-HAND RUNG can only be asked while two hands are down: right
    // after a dyad he struck with both, before anything moves either anchor.
    if (this.chainDyad) {
      this.chainDyad = false;
      const q = this.hands ? this.twohandDyad() : null;
      if (q) return q;
    }
    // THE WALK OUT OF A HARMONIC MISS, before anything else can intervene.
    if (this.recovery) {
      const q = this.recoveryQuestion();
      if (q) return q;
    }
    // A re-anchor that was served last question: did it land? The anchor is
    // whatever he played, so landing means it equals the note we asked for.
    if (this.reanchor?.served) {
      const { target, forRetry } = this.reanchor;
      this.reanchor = null;
      if (this.anchor !== target) {
        if (forRetry) {
          // He could not find the note the retry starts on, so there is no
          // point serving it. Drop it WITHOUT a verdict: no try is spent, the
          // phrase is not rested, and its failed first asking has already set
          // it due tomorrow. That is the whole penalty.
          this.log('  (re-anchor missed: the retry is dropped, the phrase is due tomorrow)');
          this.retry = null;
        } else {
          // He did not land it. Never ask twice -- fall back to the old
          // behaviour and move the anchor, so the walk cannot run off the end.
          this.anchor = this.clampAnchor(this.anchor);
          this.log(`  (re-anchor missed: anchor brought back to ${name(this.anchor)})`);
        }
      }
    }
    if (this.reanchor) { this.reanchor.served = true; return this.reanchorQuestion(this.reanchor.target); }
    if (this.retry) {
      // Straight back, before anything else, in the SAME key and register:
      // the correction has to be adjacent to the miss to be one, and constant
      // practice until correct is what the evidence backs.
      if (this.fits(this.retry.placed)) {
        // ...but a retry's first note is FREE, so if his hand has wandered off
        // it during the attempt he just failed, it is a note to find cold at
        // the worst moment. Put him on it first. Caleb: "I'm getting lost
        // during the passage and losing track of the anchor. Then my retry is
        // corrupted by not remembering what note the passage started on."
        const pivot = this.retry.placed.notes[this.retry.placed.phrase.pivot][0];
        if (pivot !== this.anchor) {
          this.reanchor = { target: pivot, forRetry: true, served: true };
          return this.reanchorQuestion(pivot);
        }
        // ...and a duo retry gets its OTHER hand placed too, the same way a
        // first asking does: the hand keeps the anchor, and the drill asks him
        // to move rather than assuming a hand is where it is not (09-13).
        return this.serveWithPlacement('retry', this.retry.placed);
      }
      this.log('  (retry dropped: the phrase no longer fits the keyboard)');
      this.retry = null;
    }
    // A key block opens (and re-opens after a burst) with its prime, and the
    // prime keeps the floor until its walk is done.
    if (this.priming) return this.primeQuestion();
    if (!this.block || this.block.asked >= BLOCK_QUESTIONS) return this.openBlock();
    while (this.remediationQueue.length > 0) {
      const raw = this.remediationQueue.shift();
      let iv = engine.inwardVariant(raw, a);
      // The plain slot's key gate does not reach here -- remediation picks its
      // own interval off the queue -- so at the entry level take whichever
      // direction lands in the key. It is usually free (both do), and when
      // neither does, the anchor itself is off the white keys because he just
      // played a wrong note; the walk gets him back either way.
      if (iv !== null && this.entryLevel() && this.block && !diatonicIn(a + iv + this.lo, this.block.key)
        && engine.feasible(a, -iv) && diatonicIn(a - iv + this.lo, this.block.key)) iv = -iv;
      if (iv !== null) {
        const target = engine.ask(iv, a, prev) + this.lo;
        return this.intervalQuestion('remediation', target);
      }
    }
    if (!this.monoPassagesOn()) this.variantQueue = this.variantQueue.filter((v) => v.kind !== 'mono');
    if (this.variantQueue.length > 0 && this.variantQueue[0].block < this.blockN) {
      const v = this.variantQueue.shift();
      const q = this.variantQuestion(v);
      if (q) return q;
    }
    // PASSAGE SHARE FOLLOWS MASTERY (CADENCE): due after N element questions,
    // N read fresh. The count restarts when one is chosen, before its placing.
    if (this.phrases && top && this.elements >= this.passageCadence().n) {
      const picked = this.pickPassage();
      if (picked) {
        this.elements = 0;
        return this.serveWithPlacement('passage', picked);
      }
    }
    // The echo game: every third plain question at the two lowest stages.
    //
    // IT USED TO BE EVERY QUESTION AT 'echo', AND THAT IS A DEAD END. At that
    // stage the echo game was the ONLY thing the plain slot could produce, so
    // a player who does not make something up got a silent 30-second window,
    // the "nothing played yet" skip, and then another silent window, forever:
    // from the outside the drill has simply stopped asking. (William,
    // 2026-09-15: four primes, all four exactly right, and then nothing the
    // drill would ask him.) Worse, the ordinary questions are what the STAGE
    // is read from, so a player pinned at 'echo' could never generate the
    // evidence that would lift him off it. Echo is a warm-up device, not a
    // drill. Two unfilled windows and it stops being offered this sitting:
    // a player who has nothing to make up is telling you so.
    // At the bottom rung the game is half the plain slot (a four-year-old may
    // have more to say by inventing than by answering -- Evelyn); at contour
    // it is a third. Never all of it at either: the ordinary questions are
    // what the stage is read from, so a player with no ordinary questions can
    // never climb. Which of the two kinds of player is at the bottom rung --
    // the one who fills the window and the one who has nothing to make up --
    // is settled by `echoEmpty`, not by the stage.
    const echoEvery = this.stage.current === 'echo' ? 2 : 3;
    if (this.echoEmpty < 2 && this.stage.current !== 'exact' && this.stage.current !== 'sizing'
      && this.plainQuestions % echoEvery === echoEvery - 1) {
      this.plainQuestions += 1;
      return { kind: 'echo', collect: true, notes: [], meter: 4, label: 'echo: the drill is quiet -- play two or three notes and it will ask for them back' };
    }
    this.plainQuestions += 1;
    // M M D, then D D M M once every size is open (`dyadTurn`). A dyad slot
    // that yields nothing falls through to the melodic question.
    const turn = dyads && top ? this.dyadTurn() : 0;
    if (turn > 0) {
      // Chords only as far as the chord ladder has opened them (CHORD_LADDER);
      // closed, this slot is a dyad like the others.
      if (turn % POLY.chordEvery === 0 && this.openChordShapes().length > 0) {
        const q = this.chordQuestion();
        if (q) return q;
      }
      // NEVER THE SAME TWO NOTES TWICE RUNNING: two dyad slots in a row made
      // that possible (a young harmonic ladder, few spans, the held note the
      // same: 1 in 6 of the second dyads in a sim). Drawn again; nothing else
      // from here -> the slot yields nothing.
      const last = this.q?.dyad ? this.q.notes.map((e) => e.midi) : [];
      for (let i = 0; i < WARMUP.dyadTries; i += 1) {
        const q = this.dyadSlot(a);
        if (!q) break;
        if (!q.notes.every((e) => last.includes(e.midi))) return q;
      }
    }
    const w = this.win;
    const key = this.block.key;
    const inKey = (t) => diatonicIn(t + this.lo, key);
    // A plain interval question is sometimes an INTERVAL CHAIN instead (the
    // gesture's slot and rate since 2026-12-04, CHAIN). Never at the lower
    // stages. Decided BEFORE the target, because the round's first call is
    // not the hard pool's to choose: THE ROUND STAYS AS IT WAS (2026-10-23).
    const chain = top && Math.random() < CHAIN.rate;
    const round = !chain && this.roundsOpen();
    // AFTER A TWO-NOTE CHORD (2026-12-07, AFTER_DYAD_KINDS) the single note
    // is drawn from intervals secure on their own, by need there; chosen
    // first so the hard pool is not consulted for a question it will not
    // serve. null (not after one, a round, nothing fits) = the slot as before.
    const after = round ? null : this.afterDyadTarget(a, inKey);
    const target = after !== null ? a + after + this.lo : engine.nextTargetIndex(a, prev, {
      // ALL SINGLE INTERVALS HARD (2026-10-23): only open intervals --
      // simple and compound -- that are not secure (engine.js `hard`). The
      // octave-wider coin flip is gone; compounds come from their own ladder.
      hard: !round,
      // DROP: dropped back to the plain question -- never right after a
      // two-note chord (only an answer alone re-climbs, and a drop from
      // there must not come back through this fallback).
      asUnsecured: this.afterSonority ? null : (i) => this.aloneDropped(i),
      pool: this.stage.pool ? this.stage.pool.flatMap((x) => [x, -x]) : null,
      bounds: { lo: this.idx(w.lo), hi: this.idx(w.hi) },
      lean: this.keyLean(a),
      // Early on the lean is not enough: it only chooses which SIDE of the
      // anchor to land on, and from a white key in C a fifth is diatonic
      // either way, so a beginner got fifths in key and learned nothing about
      // the key. Below DIATONIC_TIERS the target must actually be in it.
      only: this.crossGate(engine.state.tiersUnlocked < DIATONIC_TIERS ? inKey : null),
      // ...and when that gate has to go, a note of the chord just heard is
      // still the last thing asked (2026-12-16, crossGate).
      avoid: this.chordRepeat(),
    }) + this.lo;
    if (after === null && engine.lastFallback) this.log(`  (${engine.lastFallback}: asking from the whole open ladder)`);
    const crossed = this.crossGate(null);
    const repeats = after === null && Boolean(this.chordNotes?.has(target)); // logged below, once no line is served instead
    if (after === null && !repeats && this.hands && crossed && !crossed(target - this.lo)) this.log(`  (nothing open fits beside ${this.hands.filter((m) => m !== this.anchor).map(name).join(', ')} as well: asked anyway)`);
    // The chain picks its own scored interval (chainQuestion), so it is tried
    // BEFORE the compound check below: the gesture was built on the hard
    // pool's target and skipped whenever that was a compound, and on an
    // advanced profile the unsecured pool is mostly compounds (a 300-question
    // sim of one: 65 of 109 plain targets) -- the slot would have served a
    // chain about one time in eight instead of one in three. The target above
    // is what the slot serves when no chain can be built from here (nothing
    // secure, nothing that fits): the plain question it would have been.
    if (chain) {
      const q = this.chainQuestion();
      if (q) return q;
    }
    if (repeats) this.log(`  (nothing open fits but a note of the chord just heard, ${name(target)}: asked anyway)`);
    // The note after a two-note chord: framed at the engine's scope 'after
    // dyad' (cells only -- the interval's own record and the tier ladder never
    // see a harder context), scored into kv `afterDyad` (gradeNote). It never
    // returns to the note before twice running (afterDyadTarget), so the
    // ping-pong count only moves.
    if (after !== null) {
      this.bounces = target === this.prevAnchor ? this.bounces + 1 : 0;
      engine.ask(after, a, prev, { scope: 'after dyad' });
      const q = this.intervalQuestion('interval', target);
      q.label += `, after a two-note chord${this.afterDyad.secure(AFTER_DYAD_RUNG, signed(after)) ? ' (secure there)' : ''}`;
      return q;
    }
    // NO PING-PONG (2026-12-07, Caleb: "it asked me the same question many
    // times in a row"). A new profile has one unsecured width, and below
    // DIATONIC_TIERS only one direction stays in the key, so the hard pool
    // walked the hand between the same two notes: E4 +3, G4 -3, E4 +3, G4 -3
    // (since September; a new profile 12-07 had runs of five). One return to
    // the note before is a question; a second in a row is a rut. Then the hand
    // is moved first -- a line if one can be built, else an open interval
    // (secure ones included) that lands anywhere but back -- and the hard
    // width comes again from the new place.
    if (!round && target === this.prevAnchor) {
      if (this.bounces >= 1) {
        this.bounces = 0;
        const line = this.chainQuestion();
        if (line) { this.log('  (the same two notes again: a line first, to move the hand)'); return line; }
        const away = engine.nextTargetIndex(a, prev, {
          bounds: { lo: this.idx(w.lo), hi: this.idx(w.hi) },
          lean: this.keyLean(a),
          only: this.crossGate((t) => t + this.lo !== this.prevAnchor && (engine.state.tiersUnlocked >= DIATONIC_TIERS || inKey(t))),
          avoid: this.chordRepeat(),
        }) + this.lo;
        if (away !== this.prevAnchor) { this.log('  (the same two notes again: somewhere else first, to move the hand)'); return this.intervalQuestion('interval', away); }
      } else {
        this.bounces += 1;
      }
    } else {
      this.bounces = 0;
    }
    // A COMPOUND THE HARD POOL DREW IS ALWAYS A PLAIN QUESTION: an unsecured
    // compound is the compound ladder's to drill, alone.
    if (Math.abs(target - this.anchor) > 12) return this.intervalQuestion('interval', target);
    if (round) return this.startRound(target);
    return this.intervalQuestion('interval', target);
  }

  /**
   * THE NEXT SINGLE NOTE AFTER A TWO-NOTE CHORD (2026-12-07, AFTER_DYAD_KINDS):
   * a signed interval secure on its own, weighted by its need after a
   * two-note chord (1 unsecured there, RUNG_UPKEEP secure) x the key lean x
   * the centre pull; inside the window and the keyboard, through crossGate
   * (so never a note of the chord itself),
   * in the block key at the entry level, never a second return to the note
   * before (NO PING-PONG). null = not after one, a stage pool in force, or
   * nothing fits: the plain slot asks what it always did.
   */
  afterDyadTarget(a, inKey) {
    if (!this.afterSonority || this.stage.pool) return null;
    const e = this.engine;
    const lo = this.idx(this.win.lo);
    const hi = this.idx(this.win.hi);
    const gate = this.crossGate(this.entryLevel() ? inKey : null);
    const lean = this.keyLean(a);
    const cands = [];
    for (const d of this.secureAlone()) {
      const t = a + d;
      if (!e.feasible(a, d) || t < lo || t > hi) continue;
      if (gate && !gate(t)) continue;
      if (this.bounces >= 1 && t + this.lo === this.prevAnchor) continue;
      if (this.afterDyad.dropped(signed(d))) continue; // dropped back to alone (DROP)
      const need = this.afterDyad.secure(AFTER_DYAD_RUNG, signed(d)) ? RUNG_UPKEEP : 1;
      cands.push({ d, w: need * (lean ? lean(t) : 1) * e.centerPull(a, t) });
    }
    return this.pickWeighted(cands)?.d ?? null;
  }

  /** One first note answered right after a two-note chord, into kv `afterDyad` (AFTER_DYAD_KINDS). */
  noteAfterDyad(iv, right, quick) {
    const k = signed(iv);
    const { became, lost } = this.afterDyad.score(AFTER_DYAD_RUNG, k, right, quick);
    if (became) this.log(`  after a dyad: ${k} secure after a two-note chord`);
    if (lost) this.log(`  after a dyad: ${k} no longer secure after a two-note chord`);
    // DROP: only an interval secure on its own works at this rung.
    if (this.secureAlone().includes(iv) && this.afterDyad.shouldDrop(k, AFTER_DYAD_RUNG)) {
      const rec = this.afterDyad.drop(k, AFTER_DYAD_RUNG, ALONE);
      this.log(`  dropped: ${k} back to alone (after a two-note chord ${pct(rec.acc)})`);
    }
  }

  /**
   * AFTER A TWO-NOTE CHORD, THE OTHER NOTE STILL COUNTS (2026-11-15, Caleb).
   * The anchor collapses to the top note, but the ear keeps both: from a
   * minor third, a major sixth down from the top is a TRITONE below the
   * bottom, an interval his profile had never been asked. So right after a
   * dyad he struck with both hands (`this.hands`), the single note must make
   * a SECURE interval with the other note too. The data, same
   * asked interval, other note secure vs not (Fs3-Gs3-As3, 11-12..15): -9
   * 86% vs 37%, +7 83/59, -7 82/60, -12 73/46, -14 77/53 (+9 48/46, no
   * difference); 73% of post-dyad questions failed this test, and 61 of 274
   * of those misses were the asked interval taken from the OTHER note. It is
   * an `only` gate, so the engine's fallback still applies: nothing
   * unsecured fits -> a secure interval that fits -> nothing open fits at
   * all -> the gate is dropped (logged), never the drill. The plain slot only (interval,
   * the interval chain's first note -- a hard filter there, see buildChain --
   * and the note after a two-note chord, afterDyadTarget); queued remediation and key walks keep
   * their own targets.
   *
   * NEVER A NOTE OF THE CHORD ITSELF (2026-12-16). A unison with the other
   * note used to pass ("or a unison"), and 69 of the 587 notes asked right
   * after a dyad since 12-12 were just the dyad's other note again: 96% right
   * against 86% for a real move, so they flattered the afterDyad records and
   * asked nothing. Now the gate refuses every note of the dyad or chord just
   * answered -- the ones asked and the ones he struck (`chordNotes`), so it
   * holds after a chord and after a dyad only half struck, where there is no
   * `hands` and no secure-interval test. A preference, like the rest: when
   * the plain slot must drop the gate, the chord's notes stay out until
   * nothing else in the window is left (engine.js `avoid`), and then one is
   * asked and logged.
   */
  crossGate(only) {
    const others = this.hands ? this.hands.filter((m) => m !== this.anchor) : [];
    const repeat = this.chordRepeat();
    if (others.length === 0 && !repeat) return only;
    const cross = (t) => !repeat?.(t) && others.every((o) => { const d = t + this.lo - o; return d !== 0 && this.engine.isSecure(d); });
    return only ? (t) => only(t) && cross(t) : cross;
  }

  /** Is this target (an index) a note of the dyad or chord just answered? null when the last question was neither (crossGate). */
  chordRepeat() {
    const notes = this.chordNotes;
    return notes ? (t) => notes.has(t + this.lo) : null;
  }

  /** The sign lands in the key: the mirror target (same width, other way)
   *  being diatonic and feasible makes this one nearly unwanted. */
  keyLean(a) {
    if (!this.block) return null;
    const key = this.block.key;
    const w = this.win;
    const inKey = (t) => diatonicIn(t + this.lo, key);
    const feasible = (t) => t >= this.idx(w.lo) && t <= this.idx(w.hi);
    return (t) => {
      const mirror = 2 * a - t;
      if (inKey(t)) return inKey(mirror) && feasible(mirror) ? 1 : DIATONIC_LEAN;
      return inKey(mirror) && feasible(mirror) ? CHROMATIC_SIDE : 1;
    };
  }

  // --- the round -----------------------------------------------------------

  /** The round, once earned (ROUND): kv `canon`. */
  canonState() {
    const st = this.canonStore.load() || {};
    return { unlockedAt: st.unlockedAt ?? null, levels: { tempo: 0, lead: 0, interval: 0, ...(st.levels || {}) } };
  }

  /** Is the round what a plain interval question is now? Earned once, never lost. */
  roundsOpen() {
    if (this.stage.current !== 'exact') return false;
    const st = this.canonState();
    if (st.unlockedAt) return true;
    const duo = this.len.duo ? this.passageLength('duo') : 0;
    const r = this.reflex;
    if (duo < ROUND.duoNotes || r.length < ROUND.reflexN) return false;
    const rate = r.filter(Boolean).length / r.length;
    if (rate < ROUND.reflexRate) return false;
    st.unlockedAt = Date.now();
    this.canonStore.save(st);
    this.log(`  rounds unlocked: duo passages at ${duo} notes, ${Math.round(rate * 100)}% of the last ${r.length} intervals right within ${ROUND.reflexBeats} beats`);
    return true;
  }

  /** The dimensions a round can be played on, each at its saved level. */
  roundDims() {
    const lv = this.canonState().levels;
    const all = [
      { dim: 'tempo', level: lv.tempo, max: ROUND.tempoMax },
      { dim: 'lead', level: lv.lead, max: ROUND.leads.length - 1 },
      // Width past the ladder: nothing left to widen once every tier is open.
      { dim: 'interval', level: lv.interval, max: TIER_WIDTHS.length - this.engine.state.tiersUnlocked },
    ].map((d) => ({ ...d, level: Math.min(d.level, d.max) }));
    const open = all.filter((d) => d.level < d.max);
    return open.length ? open : all.filter((d) => d.max > 0);
  }

  /** A plain interval slot, once rounds are earned: call one of six. */
  startRound(target) {
    const dims = this.roundDims();
    const d = dims[Math.floor(Math.random() * dims.length)];
    this.round = { dim: d.dim, level: d.level, max: d.max, calls: 0, ok: 0, lost: false, pending: null };
    this.log(`round on: ${d.dim} level ${d.level}`);
    return this.roundCall(target);
  }

  /**
   * One call of the round. Its successor is chosen NOW, from the note this
   * call asks for, because it must sound on this answer's beat whatever the
   * answer turns out to be (beginQuestion schedules it). Not after a miss,
   * and not on the sixth call: that answer sounds alone.
   */
  roundCall(target) {
    const r = this.round;
    r.calls += 1;
    r.pending = null;
    const q = this.intervalQuestion('round', target);
    // After a miss the call already sounding can be the very note he landed
    // on: then it asks for that note again, on its beat, with no anchor to skip.
    if (target === this.anchor) q.notes = q.notes.filter((n) => !n.silent);
    q.round = true;
    q.roundDim = r.dim;
    q.roundLevel = r.level;
    q.lead = ROUND.leads[r.dim === 'lead' ? r.level : 0];
    q.successor = null;
    const a = this.idx(this.anchor);
    const prev = this.prevAnchor === null ? null : this.idx(this.prevAnchor);
    if (!r.lost && r.calls < ROUND.calls) {
      const t = this.idx(target);
      const key = this.block?.key ?? null;
      q.successor = this.engine.nextTargetIndex(t, a, {
        extraTiers: r.dim === 'interval' ? r.level : 0,
        scope: 'round', // only a pick: the call is framed when it is asked
        bounds: { lo: this.idx(this.win.lo), hi: this.idx(this.win.hi) },
        lean: this.keyLean(t),
        only: this.entryLevel() && key ? (x) => diatonicIn(x + this.lo, key) : null,
      }) + this.lo;
    }
    // Frame THIS call last (picking the successor framed that one), from the
    // note under the hand, exactly as a plain question is framed. A width the
    // ladder has not opened (the interval dimension) stays off it.
    const iv = target - this.anchor;
    const onLadder = iv !== 0 && Math.abs(iv) <= 12 && this.engine.unlockedWidth(iv);
    this.engine.ask(iv, a, prev, { scope: onLadder ? 'interval' : 'round' });
    q.label = `round ${r.calls}/${ROUND.calls}${r.lost ? ' (after the miss)' : ''}, ${r.dim} level ${r.level}: ${name(this.anchor)} -> ? (${signed(iv)})`;
    return q;
  }

  /** A round call is resolved: right AND on its beat, or not. */
  roundStep(q, ok) {
    const r = this.round;
    if (!r) return;
    if (!r.lost) {
      if (ok) r.ok += 1;
      else r.lost = true;
    }
    // The next call is already in his ear: it is answered, and graded, first.
    r.pending = q.successor;
    if (r.pending !== null) return;
    this.round = null;
    const won = !r.lost && r.ok >= ROUND.calls;
    const st = this.canonState();
    if (won) st.levels[r.dim] = Math.min(r.max, r.level + 1);
    this.canonStore.save(st);
    this.log(won ? `round won: ${r.ok} of ${ROUND.calls}${st.levels[r.dim] > r.level ? `, ${r.dim} now level ${st.levels[r.dim]}` : ''}`
      : `round lost on call ${r.ok + 1} of ${ROUND.calls}`);
    const runs = this.roundsStore.load() || [];
    runs.push({ ts: Date.now(), session: this.sessionId, dim: r.dim, level: r.level, calls: r.calls, ok: r.ok, won });
    this.roundsStore.save(runs.slice(-500));
  }

  beginQuestion() {
    if (this.rangeDirty) this.rebuildEngine();
    // A round's next call goes out on its beat whatever happened to the answer
    // it rides on: if the lookahead never reached it, it goes now.
    const pending = this.successorNote;
    this.successorNote = null;
    if (pending && !pending.sent) this.audio.note(pending.midi, { at: Math.max(pending.at, this.audio.now), velocity: 90, duration: pending.dur });
    const q = this.nextQ || this.makeQuestion();
    this.nextQ = null;
    this.q = q;
    // AFTER A TWO-NOTE CHORD (AFTER_DYAD_KINDS): a single interval or a line
    // served straight after a dyad/chord question has its first note scored
    // there too. Stamped as it is SERVED, so it is always what actually came
    // before; a round's calls are kind 'round' and never count.
    q.afterDyad = this.afterSonority && (q.kind === 'interval' || q.kind === 'interval chain');
    this.afterSonority = isSonority(q);
    if (q.chain) {
      this.lastChainLine = q.chain.line; // served: never the same line next time (buildChain)
      this.lineTargets = [Math.abs(q.chain.interval), ...this.lineTargets].slice(0, CHAIN.wait); // and its size waits (CHAIN)
    }
    if (q.kind !== 'interval') this.bounces = 0; // anything else between: the hand has had another question
    this.questions += 1;
    if (this.block && KEYED_KINDS.has(q.kind) && !q.warmup) this.block.asked += 1; // the prime, retries, rounds and echoes are not the key's
    this.engine.beginQuestion();
    this.harmonic.beginQuestion();
    this.meter = q.meter;
    this.barPhase = q.barPhase ?? 0; // beat 0 of the question is this far into its bar
    // TEMPO IS PER QUESTION, like the meter beside it: this excerpt's own,
    // decided before anything is scheduled against it. The grid restarts here
    // anyway (nextBarAt is beat 0 of this question), so the new beat governs
    // from the downbeat on; scheduledUntil follows it, and nothing further
    // ahead than this has been scheduled -- the click at nextBarAt is still
    // one tick away when the handover happens.
    this.bpm = this.questionTempo(q);
    this.beat = 60 / this.bpm;
    this.toleranceMs = toleranceMsFor(this.bpm);
    this.scheduledUntil = this.nextBarAt;
    const t0 = this.nextBarAt;
    // Voices in unison at the same onset are one key: keep one note (the
    // free anchor if it is among them).
    const sorted = q.notes.slice().sort((x, y) => x.b - y.b || x.midi - y.midi || (y.free ? 1 : 0) - (x.free ? 1 : 0));
    const notes = sorted.filter((n, i) => i === 0 || Math.abs(n.b - sorted[i - 1].b) > 1e-9 || n.midi !== sorted[i - 1].midi);
    // Each call note sounds for its written length, but never into the next
    // onset: a short articulation gap before every onset keeps a fast note
    // short and a repeated pitch a clear re-attack, so the rhythm is unambiguous.
    this.callT0 = t0; // where beat 0 of the question falls on the audio clock
    const sounded = notes.filter((n) => !n.silent);
    this.callNotes = sounded.map((n) => {
      const at = t0 + n.b * this.beat;
      let dur = Math.min(CALL_MAX_S, n.dur * this.beat);
      const next = sounded.find((m) => m.b > n.b + 1e-9);
      if (next) {
        const gap = (next.b - n.b) * this.beat;
        dur = Math.min(dur, gap - Math.max(CALL_GAP_MIN_S, CALL_GAP_FRAC * gap));
      }
      return [n.midi, at, Math.max(0.05, dur)];
    });
    this.callScheduled = 0;
    // A round call after the first was sounded by the call before it.
    if (q.round && pending) this.callScheduled = this.callNotes.length;
    const lastCall = this.callNotes[this.callNotes.length - 1];
    this.callEndAt = lastCall ? lastCall[1] + Math.max(lastCall[2], this.beat) : t0 + (q.window ? q.window.sec : this.beat);
    // The call's last RELEASE, not its last onset: a held lower voice can outlast the top.
    this.callSoundEnd = this.callNotes.length ? Math.max(...this.callNotes.map(([, at, dur]) => at + dur)) : null;
    this.buildGroups(notes);
    this.earliestStart = (lastCall ? this.callNotes[0][1] : t0) + this.beat; // one beat behind the call
    if (q.collect) this.earliestStart = t0; // your turn to make something up: any time
    // A round's answer has ONE beat, the lead; anything before its window is
    // not an answer (startResponse pins the beat).
    if (q.round) {
      this.roundDeadline = t0 + q.lead * this.beat;
      this.earliestStart = this.roundDeadline;
      if (q.successor !== null) {
        const dur = Math.max(0.05, Math.min(CALL_MAX_S, this.beat));
        this.successorNote = { midi: q.successor, at: this.roundDeadline, dur, sent: false };
      }
    }
    this.responseStarted = false;
    this.gi = 0;
    this.pitchClean = true;
    this.timeClean = true;
    this.timing = { notes: 0, inTime: 0, holds: 0 };
    this.remediated = 0;
    this.answered = false;
    this.lastNoteOn = null;
    this.reattack = null; // { exp, at, until }: the missed note still open for its one catch
    this.collected = [];
    this.held = new Map(); // midi -> { rowId, onAt, durSec } for notes awaiting release
    this.awaitingFinalize = false;
    this.behind = null;
    this.startedB = null;
    this.afterCall = null;
    if (q.phrase && q.kind === 'passage') this.askedThisSession.add(q.phrase.id);
    // Nothing sounds here but the call. A collect question is silence you
    // fill; a variant is the phrase you nailed in a new key, and it is the
    // new key that says so.
    if (q.round && q.successor !== null) this.nextQuestionAt = this.roundDeadline; // the caller does not wait
    this.log(`Q${this.questions}: ${q.label} @ ${this.bpm} bpm (±${this.toleranceMs.toFixed(0)}ms)${this.block && q.kind === 'interval' ? `  [${keyName(this.block.key)}]` : ''}`);
  }

  /**
   * Onset groups, each with its expected notes and their skills: the melodic
   * interval from the previous note in the same voice (and the one before,
   * for context) and the interval above the group's bass.
   */
  buildGroups(notes) {
    const groups = [];
    for (const n of notes) {
      let g = groups[groups.length - 1];
      if (!g || Math.abs(g.b - n.b) > 1e-9) {
        g = { b: n.b, notes: [], at: null, acceptFrom: null, gapMs: null };
        groups.push(g);
      }
      g.notes.push({ midi: n.midi, dur: n.dur, voice: n.voice, free: Boolean(n.free), silent: Boolean(n.silent), harmonicRef: n.harmonicRef ?? null, from: n.from ?? null, unison: Boolean(n.unison), regime: n.regime ?? null, done: false, played: null, melodicFrom: null, melodicPrev: null, harmonicFrom: null, graded: false });
    }
    const lastInVoice = new Map(); // voice -> [prev, prevPrev] midis
    // A keyed passage is heard from the note under the hand: EVERY voice's
    // first note is framed from the anchor and graded (a duo's first bass
    // note was ungraded yet fatal). Not on a retry: there the first notes
    // are free (passageQuestion), just heard, not a new leap.
    if (this.q?.placed?.key && this.q.kind !== 'retry') {
      for (const n of notes) {
        if (!lastInVoice.has(n.voice) && !n.free) lastInVoice.set(n.voice, [this.anchor, this.prevAnchor]);
      }
    }
    // EACH HAND FROM ITS OWN ANCHOR: a voice whose first note is the note a
    // hand is already on (the placing just put it there) is a unison from that
    // hand, not a leap from the pivot hand's note -- which is what it was
    // graded as until 2026-09-20, doubly: once by the placing, once here.
    const hands = this.hands && this.q?.kind !== 'retry' ? this.hands : null;
    const seenVoice = new Set();
    // The echo ask-back's first note is found again from the playback's last
    // note (the anchor): graded, on the stage's rung, like every other.
    if (this.q?.echoOf) lastInVoice.set(0, [this.anchor, this.prevAnchor]);
    for (let gi = 0; gi < groups.length; gi += 1) {
      const g = groups[gi];
      const bass = Math.min(...g.notes.map((e) => e.midi));
      for (const e of g.notes) {
        const hist = lastInVoice.get(e.voice) || [];
        const firstOfVoice = !seenVoice.has(e.voice);
        seenVoice.add(e.voice);
        if (e.from !== null) {
          e.melodicFrom = e.from; // a dyad note: from the anchor named for it
        } else if (firstOfVoice && !e.free && hands && hands.includes(e.midi)) {
          e.melodicFrom = e.midi; // the note this hand is on: a unison from its own anchor
          e.unison = true;
        } else if (hist.length > 0) {
          e.melodicFrom = hist[0];
          e.melodicPrev = hist.length > 1 ? hist[1] : (e.free || gi > 0 ? null : this.prevAnchor);
        }
        // Normally the group's bass frames every note above it; a placing
        // dyad names its reference instead, because the note being asked
        // for is usually BELOW the anchor (the left hand).
        if (e.harmonicRef !== null) e.harmonicFrom = e.harmonicRef;
        else if (g.notes.length > 1 && e.midi !== bass) e.harmonicFrom = bass;
        // A unison is graded only where a note says so (the common tone of a
        // dyad, a hand's first note in a passage): a row, never an engine
        // width. A repeated note inside a line stays as it was -- deferred,
        // not forgotten (2026-09-18: do not move the ruler mid-measurement).
        e.graded = !e.free && ((e.melodicFrom !== null && (e.melodicFrom !== e.midi || e.unison)) || e.harmonicFrom !== null);
        lastInVoice.set(e.voice, [e.midi, hist[0] ?? null]);
      }
      g.index = gi;
    }
    // the pivot voice's first melodic context is the previous anchor
    const first = groups[0]?.notes.find((e) => e.free);
    if (first) {
      for (const g of groups.slice(1)) {
        const e = g.notes.find((x) => x.voice === first.voice && x.melodicFrom === first.midi);
        if (e && e.melodicPrev === null) e.melodicPrev = this.prevAnchor;
        if (e) break;
      }
    }
    this.groups = groups;
  }

  /**
   * Tier openings go to the log: the ladders only ratchet now (engine.js
   * adjustTiers), and until 2026-10-23 no tier change was logged at all.
   */
  wireEngines() {
    const say = ({ ladder, width, tier, of }) => {
      const what = ladder === 'compound' ? 'compound interval' : ladder === 'harmonic' ? 'harmonic interval' : 'interval';
      const size = ladder === 'harmonic' ? `${width}` : `±${width}`; // the harmonic engine's skills are sizes
      this.log(`  ${what} opened: ${size} (${ladder === 'compound' ? 'compound' : 'tier'} ${tier} of ${of})`);
    };
    this.engine.onOpen = say;
    this.harmonic.onOpen = say;
  }

  rebuildEngine() {
    const { lo, hi } = this.range.current;
    const newLo = Math.min(lo, this.anchor);
    const newHi = Math.max(hi, this.anchor);
    if (newLo === this.lo && newHi === this.hi) {
      this.rangeDirty = false;
      return;
    }
    for (const which of ['engine', 'harmonic']) {
      const old = this[which];
      this[which] = this.makeEngine(newLo, newHi, FLUENT_NORM_MS, which);
      this[which].adopt(old, this.lo - newLo);
    }
    this.wireEngines();
    this.lo = newLo;
    this.hi = newHi;
    this.rangeDirty = false;
    this.log(`engine range now ${newLo}..${newHi}`);
  }

  // --- scheduling ----------------------------------------------------------

  tick() {
    this.syncClock(0.05);
    const now = this.audio.now;
    // Silence only counts once an answer is actually possible: never during
    // the wait between questions, and never before the call has finished.
    // EXCEPT A WAIT THAT CANNOT END. The next question waits for every key to
    // come up, so a key whose release never arrived (a toddler on the
    // octave buttons, 2026-09-25: D#3 down for good, the drill parked on an
    // answered Q2 with the pulse running and no way out) held it forever.
    // Silence there is the same silence: nothing pressed for the timeout.
    if (!this.answered || this.nextQuestionAt === Infinity) {
      const idleSince = Math.max(this.lastInputAt, this.audioToPerf(this.callEndAt));
      const unstarted = !this.answered && this.behind === null && this.stage.current === 'exact' && !this.q.window && !this.q.collect;
      const startMs = ANSWER_START_BEATS * this.beat * 1000;
      if (unstarted && startMs < this.stage.timeoutMs && performance.now() - idleSince > startMs) {
        this.endSession(`no answer within ${ANSWER_START_BEATS} beats`);
        return;
      }
      if (performance.now() - idleSince > this.stage.timeoutMs) {
        // THE ECHO WINDOW IS THE ONE QUESTION WHERE THE DRILL HAS PLAYED
        // NOTHING, so silence there means "I have not thought of anything
        // yet", not "I have gone away" -- and a player thinking about what to
        // make up is doing the task, not failing to. It moves on instead of
        // ending the session; the ordinary question that follows ends it in
        // the usual way if the player really has left. (William, 2026-09-11:
        // four windows, two figures -- and both of the other two ended his
        // session, which is the whole of what was wrong here.)
        if (!this.answered && this.q.collect && this.collected.length === 0) {
          this.echoEmpty += 1;
          this.log(`  nothing played yet: moving on${this.echoEmpty >= 2 ? ' (and the echo game is done for this sitting)' : ''}`);
          this.lastPlayedAt = now;
          this.completeQuestion();
        } else {
          this.endSession(`${Math.round(this.stage.timeoutMs / 1000)}s of silence`);
          return;
        }
      }
    }
    const horizon = now + SCHEDULE_AHEAD_S;
    while (this.scheduledUntil < horizon) {
      const beatIndex = Math.round((this.scheduledUntil - this.nextBarAt) / this.beat);
      const beatTime = this.nextBarAt + beatIndex * this.beat;
      // THE PULSE DROPS FOR THE WINDOW. The grid keeps counting underneath
      // (scheduledUntil still advances) so nothing has to be restarted; the
      // clicks simply are not played, and the next question sets its own
      // downbeat anyway.
      if (beatTime >= now && beatTime < horizon && !this.q.window) {
        const inBar = (((beatIndex + this.barPhase) % this.meter) + this.meter) % this.meter;
        this.audio.click(beatTime, { accent: inBar === 0 });
      }
      this.scheduledUntil = beatTime + this.beat;
    }
    const succ = this.successorNote;
    if (succ && !succ.sent && succ.at < horizon) {
      this.audio.note(succ.midi, { at: Math.max(succ.at, now), velocity: 90, duration: succ.dur });
      succ.sent = true;
    }
    while (this.callScheduled < this.callNotes.length && this.callNotes[this.callScheduled][1] < horizon) {
      const [midi, at, duration] = this.callNotes[this.callScheduled];
      // A note whose time has already passed (the event loop stalled past the
      // lookahead) plays now, bunched against its neighbour; say so in the log.
      if (at < now - 0.005) this.log(`  call note ${this.callScheduled + 1} late by ${Math.round((now - at) * 1000)}ms`);
      this.audio.note(midi, { at: Math.max(at, now), velocity: 90, duration });
      this.callScheduled += 1;
    }
    if (!this.answered) {
      const q = this.q;
      if (q.window && now >= this.callT0 + q.window.sec) {
        this.closeWindow(q.window);
        this.completeQuestion();
      } else if (q.window) {
        // still open: the silence is the question
      } else if (q.collect) {
        this.collectTick(now);
      } else if (q.round && now >= this.roundDeadline + this.toleranceMs / 1000) {
        // The answer's beat has gone by: whatever is left of it is missed.
        this.abandonResponse({ quiet: true });
      } else if (this.responseStarted && this.keysDown.size === 0) {
        // A beat of silence once the pending group's time has come means you
        // are done, whatever is left: the rest is missed and the reply comes.
        const g = this.groups[this.gi];
        const quietSince = Math.max(this.lastPlayedAt ?? -Infinity, this.lastReleasedAt ?? -Infinity, g.at);
        const quiet = QUIET_BEATS[q.kind] ?? QUIET_BEATS_BEFORE_NEXT;
        const wait = Math.max(quiet * this.beat, MIN_QUIET_S);
        if (now >= quietSince + wait - this.toleranceMs / 1000) this.abandonResponse({ waited: quiet });
      }
    }
    if (this.answered) {
      // The reply comes as soon as you have been silent for a beat: no key
      // down, nothing pressed or released for QUIET_BEATS_BEFORE_NEXT beats.
      // The next call starts on the first click after that. The pulse itself
      // never moves; only the bar's accent pattern restarts there.
      if (this.q.round && this.q.successor !== null) {
        // fixed lead, set in beginQuestion: never renegotiated by silence
      } else if (this.keysDown.size === 0) {
        const quietSince = Math.max(this.lastPlayedAt ?? -Infinity, this.lastReleasedAt ?? -Infinity);
        // A release within the timing tolerance after a click counts as on it.
        const earliest = Math.max(quietSince - this.toleranceMs / 1000 + Math.max(QUIET_BEATS_BEFORE_NEXT * this.beat, MIN_QUIET_S), now);
        const n = Math.ceil((earliest - this.nextBarAt) / this.beat - 1e-6);
        this.nextQuestionAt = this.nextBarAt + n * this.beat;
      } else {
        this.nextQuestionAt = Infinity;
      }
      if (now >= this.nextQuestionAt - SCHEDULE_AHEAD_S) {
        if (this.awaitingFinalize) this.finalizeQuestion();
        // Never at a time already gone -- except a round's next call, which
        // has already sounded there.
        if (!(this.q.round && this.q.successor !== null)) while (this.nextQuestionAt < now) this.nextQuestionAt += this.beat;
        this.nextBarAt = this.nextQuestionAt;
        this.beginQuestion();
      }
    }
  }

  // --- the echo game -------------------------------------------------------

  /** Your two or three notes are in once a beat of silence follows them (or four notes). */
  collectTick(now) {
    const c = this.collected;
    if (c.length === 0) return;
    const quiet = this.keysDown.size === 0 && now >= Math.max(this.lastPlayedAt, this.lastReleasedAt ?? 0) + this.beat;
    if (c.length < 4 && !quiet) return;
    if (c.length < 2) { this.collected = []; return; } // one note is not a figure: keep waiting
    const first = c[0].at;
    const notes = c.map((n, i) => {
      const b = Math.max(i, Math.round((n.at - first) / this.beat));
      return { midi: n.midi, b, dur: 1, voice: 0 };
    });
    for (let i = 1; i < notes.length; i += 1) if (notes[i].b <= notes[i - 1].b) notes[i].b = notes[i - 1].b + 1;
    // Their own figure comes straight back AS THE CALL: hearing it and being
    // asked for it are one question, because the drill never plays anything
    // it is not asking for. Every note is graded, the first included (it is
    // their note, not the anchor under the hand).
    this.echoEmpty = 0;
    this.log(`  your figure: ${notes.map((n) => name(n.midi)).join(' ')}`);
    this.nextQ = { kind: 'echo', echoOf: true, notes: notes.map((n) => ({ ...n })), meter: 4, label: `echo: now you: ${notes.map((n) => name(n.midi)).join(' ')}` };
    this.lastPlayedAt = now;
    this.completeQuestion();
  }

  // --- grading -------------------------------------------------------------

  /** Does this key press match an expected note? The free pivot also accepts
   *  the anchor itself when the phrase sits an octave away. */
  matches(e, note) {
    return note === e.midi || (e.free && Boolean(this.q.octave) && note === this.anchor);
  }

  /**
   * Your first note starts the response. It belongs to the first group or,
   * when the first group is only the free anchor, to the second (you may
   * skip the note you already know). It snaps to a whole number of beats
   * (>= 1) behind the call; every group is then expected relative to it.
   */
  startResponse(note, atAudio) {
    const g = this.groups;
    let j = 0;
    // A first note that is not the free anchor belongs to the second group
    // when it matches it, when the anchor was never sounded, or when the
    // question says its anchor is optional (interval kinds: the anchor is the
    // note you just played, so a wrong first note is a wrong target).
    if (g.length > 1 && g[0].notes.every((e) => e.free) && !g[0].notes.some((e) => this.matches(e, note)) &&
        (g[1].notes.some((e) => !e.free && this.matches(e, note)) || g[0].notes.every((e) => e.silent) || this.q.optionalAnchor)) {
      j = 1;
      for (const e of g[0].notes) e.done = true;
    }
    const callAt = this.callT0 + g[j].b * this.beat; // when the call sounded (or would have) this group
    // A round's answer has one beat, the lead: off it is off time, not a later beat.
    const behind = this.q.round ? this.q.lead : Math.max(1, Math.round((atAudio - callAt) / this.beat));
    const T = callAt + behind * this.beat;
    for (const grp of g) grp.at = T + (grp.b - g[j].b) * this.beat;
    let prevAt = T - this.beat; // the first group's own window is +/- half a beat
    for (let k = j; k < g.length; k += 1) {
      const gap = g[k].at - prevAt;
      g[k].gapMs = gap * 1000;
      g[k].acceptFrom = g[k].at - Math.min(this.beat / 2, gap / 2);
      prevAt = g[k].at;
    }
    this.gi = j;
    this.behind = behind;
    this.startedB = g[j].b; // the call beat `behind` counts from (tempoQuick)
    this.afterCall = this.callSoundEnd === null ? null : (atAudio - this.callSoundEnd) / this.beat;
    this.responseStarted = true;
    this.log(`  response started ${behind} beat${behind === 1 ? '' : 's'} behind${j === 1 ? ' (skipping the anchor)' : ''}`);
  }

  /** A key was released: grade how long the matching note was held. */
  onNoteOff({ note, at }) {
    this.audio.stopVoice(note); // always release the sound, even when not grading
    this.keysDown.delete(note);
    this.lastReleasedAt = this.perfToAudio(at);
    if (this.state !== 'QUESTION') return;
    const h = this.held.get(note);
    if (!h) return;
    this.held.delete(note);
    this.gradeHold(h, this.perfToAudio(at));
    if (this.awaitingFinalize && this.held.size === 0) this.finalizeQuestion();
  }

  gradeHold(h, offAtAudio, stillHeld = false) {
    const heldSec = Math.max(0, offAtAudio - h.onAt);
    // Too short is judged against what the call actually sounded (capped);
    // too long against the written value, so a long final note is never
    // penalized for being held as written.
    const shortMin = DUR_SHORT_FRAC * h.heardSec;
    const longMax = DUR_LONG_FRAC * h.durSec + DUR_LONG_PAD_S;
    const ok = heldSec >= shortMin && (stillHeld || heldSec <= longMax);
    this.db.updateHeld(h.rowId, heldSec * 1000, ok);
    if (!ok) {
      this.timeClean = false;
      this.timing.holds += 1;
      this.log(`  hold ${heldSec < shortMin ? 'short' : 'long'} ${(heldSec * 1000).toFixed(0)}ms (want ~${(h.heardSec * 1000).toFixed(0)}ms)`);
    }
  }

  handleAnswer(note, velocity, atAudio) {
    if (this.answered) return; // between questions: free play
    const q = this.q;
    if (q.window) {
      if (atAudio >= this.callT0) q.window.pressed.push(note); // before it opened: a stray key
      return;
    }
    if (q.collect) { this.collected.push({ midi: note, at: atAudio }); return; }
    if (!this.responseStarted) {
      if (atAudio < this.earliestStart - this.beat / 2) return; // still the call: free
      this.startResponse(note, atAudio);
    }
    // ONE RE-ATTACK. You missed a note and went back for it before the next
    // one was due. That is the amateur recovery -- the professional one is to
    // say nothing and get back onto the line further down (`recovered` in
    // src/rungs.js) -- and it is the one that proves you HEARD the mistake.
    // Before this, the press was thrown away unread: it arrives ahead of the
    // next group's window, and the line below dropped it.
    //
    // It is graded as a catch, not as a note: the miss stands (a passage
    // still fails on exact pitch, first try) and the grid does not move. You
    // get exactly ONE -- the next press closes the window whatever it is, so
    // hunting through four pitches is searching, not catching.
    const re = this.reattack;
    if (re) {
      this.reattack = null;
      if (note === re.exp.midi && atAudio < re.until && !this.dueNow(note, atAudio)) {
        re.exp.selfCorrected = true;
        if (re.exp.rowId) this.db.selfCorrected(re.exp.rowId);
        this.log(`  caught it: ${name(note)}, ${Math.round((atAudio - re.at) * 1000)}ms later`);
        return;
      }
    }
    let g = this.groups[this.gi];
    if (atAudio < g.acceptFrom) return; // ahead of this group's slot: free
    // Ignore an exact double-trigger of the same key (hardware bounce, or a
    // controller that sends on two ports at once).
    if (this.lastNoteOn && note === this.lastNoteOn.midi && atAudio - this.lastNoteOn.at < DEBOUNCE_S) {
      this.lastNoteOn = { midi: note, at: atAudio };
      return;
    }
    this.lastNoteOn = { midi: note, at: atAudio };

    const pending = (grp) => grp.notes.filter((e) => !e.done);
    let exp = pending(g).find((e) => this.matches(e, note));
    if (!exp) {
      // Moving on to the next group abandons what is left of this one.
      const next = this.groups[this.gi + 1];
      if (next && atAudio >= next.acceptFrom && pending(next).some((e) => !e.free && this.matches(e, note))) {
        for (const e of pending(g)) if (!e.free) this.gradeNote(g, e, note, velocity, null, false, { abandoned: true });
        for (const e of g.notes) e.done = true;
        this.closeGroup(g);
        this.gi += 1;
        g = next;
        exp = pending(g).find((e) => this.matches(e, note));
      }
    }
    let correct = true;
    if (!exp) {
      // Wrong note: it consumes the nearest pending GRADED note of the group.
      // When only free notes are pending (the pivot, a retry's first notes),
      // it consumes nothing: free means free, never fatal. The right note may
      // still follow, or the next group may simply begin.
      let cands = pending(g).filter((e) => !e.free);
      if (cands.length === 0) {
        // One fumble is free; a second wrong press on the same free notes
        // means the player has moved on: the free notes are skipped and this
        // press is graded against the next group (a transposed shape must
        // not be swallowed press after press).
        g.fumbles = (g.fumbles || 0) + 1;
        if (g.fumbles === 1 || !this.groups[this.gi + 1]) {
          this.log(`  (${name(note)} on a free note: ignored)`);
          return;
        }
        for (const e of g.notes) e.done = true;
        this.closeGroup(g);
        this.gi += 1;
        g = this.groups[this.gi];
        exp = pending(g).find((e) => this.matches(e, note));
        if (exp) { correct = true; } else {
          cands = pending(g).filter((e) => !e.free);
          if (cands.length === 0) { this.log(`  (${name(note)} on a free note: ignored)`); return; }
        }
      }
      if (!exp) {
        exp = cands.reduce((best, e) => (Math.abs(e.midi - note) < Math.abs(best.midi - note) ? e : best), cands[0]);
        correct = false;
      }
    }
    this.gradeNote(g, exp, note, velocity, atAudio, correct);
    exp.done = true;
    exp.played = note;
    if (pending(g).every((e) => e.free)) {
      for (const e of g.notes) e.done = true;
      this.closeGroup(g);
      this.gi += 1;
      if (this.gi >= this.groups.length) this.completeQuestion(atAudio);
    }
    // A missed note stays open for one re-attack, until the next note is
    // actually due (its onset, not its accept window: a player who stops to
    // fix something is behind by then, and that is the whole point).
    if (!correct && exp.graded && !this.answered) {
      const next = this.groups[this.gi];
      this.reattack = { exp, at: atAudio, until: next && next.at !== null ? next.at : atAudio + this.beat };
    } else {
      this.reattack = null;
    }
  }

  /** Is this pitch a pending note of the group that is accepting right now?
   *  Then it is that note, played on time, not a catch of the last one. */
  dueNow(note, atAudio) {
    const g = this.groups[this.gi];
    return Boolean(g && g.acceptFrom !== null && atAudio >= g.acceptFrom
      && g.notes.some((e) => !e.done && !e.free && e.midi === note));
  }

  /** Is this an isolated interval answer (the stage's business)? */
  isolatedKind(q = this.q) {
    return ['interval', 'discrimination', 'remediation', 'rework', 'round'].includes(q.kind) || q.echoOf;
  }

  /**
   * ONE attempt per note, on pitch AND timing (against its group's onset).
   * Each of the note's skills is reported to its engine. `atAudio` null =
   * the note was never played (its group was abandoned).
   */
  gradeNote(g, exp, note, velocity, atAudio, correct, { abandoned = false } = {}) {
    const q = this.q;
    const onsetMs = atAudio === null ? null : (atAudio - g.at) * 1000;
    const tol = Math.min(this.toleranceMs, 0.4 * g.gapMs);
    const inTime = correct && onsetMs !== null && Math.abs(onsetMs) <= tol;
    // A gesture, an interval chain, a variant and the block's prime are scored
    // like a passage for engine evidence: heard in context, they inform the
    // engine at passage scope but never
    // moves the interval tier ladder, which only clean isolated probes own.
    //
    // EXCEPT THE PRIME AT THE ENTRY LEVEL (2026-09-27). Below DIATONIC_TIERS
    // a plain question is held inside the block key too, so the warm-up and
    // the probe are the same ask from the same silent anchor -- and keeping
    // the warm-up off the ladder left a beginner almost nothing that moved
    // it: a player who never missed was still on tier 2 after 165 questions
    // (12 had counted), and the violinist on 09-27 had 59 of 667 count.
    const primeProbe = Boolean(q.prime) && this.entryLevel();
    const passage = Boolean(q.phrase) || Boolean(q.gesture) || Boolean(q.chain) || (Boolean(q.prime) && !primeProbe) || Boolean(q.correction) || Boolean(q.recovery);
    const rtNorm = inTime ? Math.min(Math.abs(onsetMs), this.beat * 1000) / this.beat : null;
    const from = exp.melodicFrom ?? exp.harmonicFrom ?? this.anchor;
    // The stage's credit: what this note counts as for the engine and the
    // streak. At the top it is the note itself; below, direction or size.
    const isolated = this.isolatedKind(q);
    const played = atAudio === null ? null : note;
    let credit = correct;
    let heightErr = false;
    // The prime is credited on the stage's rung even though it is not an
    // isolated probe: below the exact stage it is the only thing the drill
    // asks for that a passage would otherwise cover, and a beginner who
    // arpeggiates in the right direction has done what he was asked. It
    // never moves the stage, and moves the ladder only at the entry level
    // (`primeProbe` above).
    if ((isolated || q.prime || q.recovery) && exp.melodicFrom !== null) {
      credit = this.stage.credit(exp.melodicFrom, exp.midi, played);
      // A COMPOUND ASK AN OCTAVE OFF IS SIMPLY WRONG (2026-10-23). It used to
      // be credited on pitch class, the octave judged apart; a compound is
      // its own skill now, so the row records the octave error and nothing
      // is credited for it.
      if (q.compound && !correct && played !== null && Math.abs(played - exp.midi) === 12) heightErr = true;
    }
    // A PAIR QUESTION (a dyad, a placing) is judged
    // when its group closes (judgeSonority): two notes carry two degrees of
    // freedom and a wrong one is charged to ONE ear, never both. Here only
    // the row is written.
    if (exp.graded && !q.navigation && !q.pair) {
      if (exp.melodicFrom !== null && exp.melodicFrom !== exp.midi) {
        const raw = exp.midi - exp.melodicFrom;
        // Passage scope folds a compound onto its simple interval (scoreInterval
        // does too). An ISOLATED compound was framed as itself by
        // nextTargetIndex and resolves against its own record, so `iv` is not
        // read for it.
        const iv = Math.abs(raw) > 12 ? simpleOf(raw) : raw;
        const prev = exp.melodicPrev;
        if (passage) this.engine.ask(iv, this.idx(exp.melodicFrom), prev === null ? null : this.idx(prev), { scope: 'passage' });
        else if (primeProbe) this.engine.ask(iv, this.idx(exp.melodicFrom), null, { scope: 'interval' });
        if (!credit) {
          this.engine.reportMiss(this.idx(exp.melodicFrom), played === null ? this.idx(exp.melodicFrom) : this.idx(note));
          if (passage && !q.correction && Math.abs(iv) >= 3 && this.remediated < REMEDIATE_MAX_PER_PASSAGE &&
              this.engine.predictedAcc(iv, this.idx(exp.melodicFrom)) < 0.8) {
            this.remediationQueue.push(simpleOf(iv));
            this.remediated += 1;
          }
        }
        // QUICK = started within WIDE.reflexBeats of the call: the reflex that
        // makes an interval SECURE (engine.js isSecure). `this.behind` is set
        // by startResponse on his first note, before any note is graded; an
        // unplayed answer has none and is never quick. A ROUND's beat is
        // pinned to its lead (2-4 beats by design), so there quick is right
        // AND on that beat -- the round's own test.
        const quick = correct && (q.round ? inTime : (this.behind ?? 99) <= WIDE.reflexBeats);
        this.engine.reportResolved(rtNorm, { quick });
        // The single note after a two-note chord (AFTER_DYAD_KINDS), as asked
        // (a compound as itself): right on first attempt, quick as above.
        if (q.afterDyad && q.kind === 'interval') this.noteAfterDyad(raw, correct, quick);
        // Not after one: the plain question an interval re-climbs on (DROP).
        else if (q.kind === 'interval') this.noteAlone(raw, correct, quick);
      }
      if (exp.harmonicFrom !== null) {
        // By SIZE: a placing dyad's note sits below its reference, and a
        // sixth is a sixth whichever of the two you were already holding.
        const iv = simpleOf(Math.abs(exp.midi - exp.harmonicFrom)); // the ladder knows simple intervals only
        const dyad = Boolean(q.dyad) && !q.chord && !q.placing && !q.recovery; // a dyad was framed by nextTargetIndex; chord, placing and recovery tones are framed here
        if (!dyad) this.harmonic.ask(iv, this.idx(exp.harmonicFrom), null, { scope: 'passage' });
        if (!correct) {
          this.harmonic.reportMiss(this.idx(exp.harmonicFrom), played === null ? this.idx(exp.harmonicFrom) : this.idx(note), { confuse: dyad });
          this.queueRecovery(exp.harmonicFrom, exp.midi);
        }
        this.harmonic.reportResolved(rtNorm, { quick: correct && (this.behind ?? 99) <= WIDE.reflexBeats });
      }
    }
    // The stage sees isolated answers, a round's included: since 2026-10-05 a
    // round IS the plain question once earned, graded the same.
    exp.inTime = inTime;
    if (isolated && exp.graded && exp.melodicFrom !== null) {
      if (this.stage.observe(exp.melodicFrom, exp.midi, played)) this.stageMoved();
    }
    if (exp.graded) this.noteGraded(correct); // the overall window that sets passage length (LEN)
    const rowId = this.db.attempt({
      sessionId: this.sessionId, anchor: from, target: exp.midi, played: note, velocity, correct,
      firstAttempt: true, onsetMs, question: this.questions, kind: q.kind,
      phraseId: q.phrase?.id ?? null, position: g.index, graded: exp.graded, inTime, beatMs: this.beat * 1000,
      credit: isolated || q.prime ? credit : null, stage: isolated || q.prime ? this.stage.current : null, heightErr: q.compound ? heightErr : null,
      voice: exp.voice ?? null, behind: this.behind, afterCall: this.afterCall,
      key: this.block ? keyName(this.block.key) : null,
      regime: exp.regime ?? q.regime ?? null, containsAnchor: q.pair ? exp.unison : null,
    });
    exp.rowId = rowId; // so a re-attack can mark this note caught
    // Remember this key press so its release can be graded for duration.
    if (exp.graded && correct) {
      const durSec = exp.dur * this.beat;
      this.held.set(note, { rowId, onAt: atAudio, durSec, heardSec: Math.min(durSec, CALL_MAX_S) });
    }
    if (exp.graded && atAudio !== null) {
      this.timing.notes += 1;
      if (inTime) this.timing.inTime += 1;
    }
    if (!credit) this.pitchClean = false;
    if (!inTime) this.timeClean = false;
    const chord = g.notes.length > 1 ? ` [chord ${g.index + 1}]` : '';
    if (abandoned) {
      this.log(`  missed ${name(exp.midi)}${chord}`);
      return;
    }
    const why = correct ? '' : ` (${exp.unison ? 'the note you were on' : exp.melodicFrom !== null ? signed(exp.midi - exp.melodicFrom) : exp.harmonicFrom !== null ? (exp.midi > exp.harmonicFrom ? `+${exp.midi - exp.harmonicFrom} above bass` : `${exp.midi - exp.harmonicFrom} below`) : 'anchor'})`;
    const mark = correct ? 'correct' : credit ? `~ ${name(note)} wanted` : `x ${name(note)} wanted`;
    const creditNote = heightErr ? ' -- an octave off (a compound: wrong)' : !correct && credit ? (this.stage.current === 'contour' || this.stage.current === 'echo' ? ' -- right direction' : ' -- close') : '';
    this.log(
      `  ${mark} ${name(exp.midi)}${why}${chord}, onset ${onsetMs >= 0 ? '+' : ''}${onsetMs.toFixed(0)}ms${correct && !inTime ? (onsetMs < 0 ? ' EARLY' : ' LATE') : ''}${creditNote}`,
    );
  }

  /** A group is done, however it ended: judge a pair, or record one. */
  closeGroup(g) {
    if (g.closed) return;
    g.closed = true;
    const notes = g.notes.filter((e) => !e.silent);
    if (notes.length !== 2) return;
    if (this.q.pair) this.judgeSonority(g, notes);
    else if (this.q.phrase) this.recordSonority(g, notes);
  }

  /**
   * TWO NOTES, TWO DEGREES OF FREEDOM, ONE CHARGE PER WRONG NOTE. The pair he
   * PLAYED is the sonority (span_played: the interval between his two notes,
   * whatever was asked of either); the harmonic verdict is on that, folded
   * to the simple interval. A wrong note is debited to whichever ear
   * predicted it worse -- the melodic engine's estimate for the departure
   * that note was asked to make, or the harmonic engine's for the span --
   * and the other ear gets no trial for it. When both predicted it fine
   * (>= PREDICTS_FINE) it is a PROGRESSION miss: recorded, charged to
   * nothing, the voice-leading object that harmonic-motion scoring will be
   * designed from. A common tone that was not struck is the question's miss
   * and no ear's: a row.
   *
   * The convergence data is what rules out "harmonic reported, never
   * charged": arriving on an octave is made of steps he plays at 80% in
   * isolation and fails 60-86% of the time. Under that rule the harmonic
   * ladder would never learn his worst event.
   *
   * The recovery walk follows the charge: a harmonic miss walks; a melodic
   * one does not (the melodic remediation queue stays closed to dyads).
   */
  judgeSonority(g, notes) {
    const q = this.q;
    const [lo, hi] = notes[0].midi < notes[1].midi ? notes : [notes[1], notes[0]];
    const regime = lo.regime ?? q.regime ?? 'departure';
    const melodicScope = regime === 'twohand' ? 'twohand' : 'departure';
    const plain = q.kind === 'dyad' || q.kind === 'dyad discrimination';
    const harmonicScope = plain ? 'interval' : 'passage'; // only the slot's own dyads move the span ladder
    const spanExpected = hi.midi - lo.midi;
    const both = lo.played !== null && hi.played !== null;
    const spanPlayed = both ? Math.abs(hi.played - lo.played) : null;
    const harmonicOk = both && simpleOf(spanPlayed) === simpleOf(spanExpected);
    const ok = (e) => e.played === e.midi;
    const wide = spanExpected > 12; // its own skill (WIDE), never the harmonic engine's
    const hAcc = wide ? (this.wideState().sizes[spanExpected]?.acc ?? 0.5) : this.harmonic.predictedAcc(simpleOf(spanExpected), this.idx(lo.midi), null);
    const mAcc = (e) => (e.unison || e.melodicFrom === null ? null : this.engine.predictedAcc(simpleOf(e.midi - e.melodicFrom), this.idx(e.melodicFrom), null));
    const trial = (e) => {
      // one melodic trial for this note at the rung's scope: asked, missed or not, resolved
      const iv = simpleOf(e.midi - e.melodicFrom);
      this.engine.ask(iv, this.idx(e.melodicFrom), null, { scope: melodicScope });
      if (!ok(e)) this.engine.reportMiss(this.idx(e.melodicFrom), e.played === null ? this.idx(e.melodicFrom) : this.idx(e.played), { confuse: true });
      this.engine.reportResolved(null);
    };
    let charged = null;
    let harmonicMiss = null; // { from, missed }
    for (const e of [lo, hi]) {
      if (ok(e)) { if (!e.unison) trial(e); continue; }
      if (e.unison) { charged = charged ?? 'unison'; continue; } // the note he was on, not struck: no ear
      const m = mAcc(e);
      const other = e === lo ? hi : lo;
      if (m !== null && m >= PREDICTS_FINE && hAcc >= PREDICTS_FINE) { charged = 'progression'; continue; }
      // The pair he played IS the pair that was asked (a semitone below asked,
      // a semitone above played: same sonority, wrong side of the anchor):
      // the harmonic ear cannot be the culprit, whatever it predicted. That is
      // a departure error and it is the melodic ear's. (2026-09-20, session
      // 269 Q11: charged harmonic because the restarted harmonic engine still
      // predicted 0.5 for everything.)
      if (m !== null && (harmonicOk || m < hAcc)) { trial(e); charged = charged === 'harmonic' ? 'harmonic' : 'melodic'; continue; }
      charged = 'harmonic';
      harmonicMiss = harmonicMiss ?? { from: other.midi, missed: e.midi };
    }
    if (harmonicMiss) {
      if (!wide) {
        this.harmonic.ask(simpleOf(spanExpected), this.idx(lo.midi), null, { scope: harmonicScope });
        this.harmonic.reportMiss(this.idx(lo.midi), this.idx(lo.midi) + (spanPlayed ?? 0), { confuse: spanPlayed !== null });
        this.harmonic.reportResolved(null);
      }
      this.queueRecovery(harmonicMiss.from, harmonicMiss.missed);
    } else if (ok(lo) && ok(hi) && !wide) {
      this.harmonic.ask(simpleOf(spanExpected), this.idx(lo.midi), null, { scope: harmonicScope });
      // QUICK for the span's reflex (engine.js isSecure): both right and
      // started within WIDE.reflexBeats, the line the WIDE records draw too.
      this.harmonic.reportResolved(null, { quick: (this.behind ?? 99) <= WIDE.reflexBeats });
    }
    // THE SPAN'S OWN RUNG (DYAD_SPAN_RUNGS, 2026-12-04): the slot's own dyads,
    // one entry per QUESTION -- both notes right (the common tone included on
    // rung 1), quick = started within WIDE.reflexBeats, as the harmonic
    // engine's span reflex just above. Wide dyads stay out: their difficulty
    // is the span's (WIDE), not the rung's.
    if (plain && !wide && spanExpected >= 1) this.noteSpanRung(regime === 'twohand' ? 3 : q.contains ? 1 : 2, spanExpected, ok(lo) && ok(hi), (this.behind ?? 99) <= WIDE.reflexBeats);
    if (wide && WIDE_KINDS.has(q.kind)) this.noteWide(spanExpected, ok(lo) && ok(hi), ok(lo) && ok(hi) && (this.behind ?? 99) <= WIDE.reflexBeats);
    // The chord ladder's per-span windows (CHORD_LADDER): a plain dyad within
    // an octave, both notes right and started within WIDE.reflexBeats.
    if (q.kind === 'dyad' && !wide && spanExpected > 0) this.noteChordLadder('dyad', ok(lo) && ok(hi) && (this.behind ?? 99) <= WIDE.reflexBeats, spanExpected);
    const prev = this.prevSonority && (this.prevSonority.question === this.questions || (this.prevSonority.question === this.questions - 1 && q.dyad)) ? this.prevSonority : null;
    this.db.sonority({
      sessionId: this.sessionId, question: this.questions, kind: q.kind, regime, position: g.index,
      loExpected: lo.midi, hiExpected: hi.midi, loPlayed: lo.played, hiPlayed: hi.played, loFrom: lo.melodicFrom, hiFrom: hi.melodicFrom,
      loOk: ok(lo), hiOk: ok(hi), spanExpected, spanPlayed, harmonicOk, containsAnchor: lo.unison || hi.unison, charged,
      melodicAccLo: mAcc(lo), melodicAccHi: mAcc(hi), harmonicAcc: hAcc,
      prevSpanExpected: prev?.spanExpected ?? null, prevSpanPlayed: prev?.spanPlayed ?? null,
      key: this.block ? keyName(this.block.key) : null,
    });
    this.prevSonority = { question: this.questions, spanExpected, spanPlayed };
    const heard = harmonicOk ? 'heard' : spanPlayed === null ? 'one note only' : `played as a ${intervalName(spanPlayed)}`;
    const ear = charged === null ? '' : charged === 'progression' ? ' -- neither ear predicts it: a progression miss, recorded' : charged === 'unison' ? ' -- the common tone was not played' : ` -- charged to the ${charged} ear`;
    this.log(`  sonority: ${intervalName(spanExpected)} ${heard}${ear}`);
  }

  /** A two-note group inside a passage: recorded as a pair, charged to nothing here (the notes were). */
  recordSonority(g, notes) {
    const q = this.q;
    const [lo, hi] = notes[0].midi < notes[1].midi ? notes : [notes[1], notes[0]];
    const spanExpected = hi.midi - lo.midi;
    const both = lo.played !== null && hi.played !== null;
    const spanPlayed = both ? Math.abs(hi.played - lo.played) : null;
    const prev = this.prevSonority?.question === this.questions ? this.prevSonority : null;
    this.db.sonority({
      sessionId: this.sessionId, question: this.questions, kind: q.kind, regime: 'passage', position: g.index,
      loExpected: lo.midi, hiExpected: hi.midi, loPlayed: lo.played, hiPlayed: hi.played, loFrom: lo.melodicFrom, hiFrom: hi.melodicFrom,
      loOk: lo.free ? null : lo.played === lo.midi, hiOk: hi.free ? null : hi.played === hi.midi,
      spanExpected, spanPlayed, harmonicOk: both ? simpleOf(spanPlayed) === simpleOf(spanExpected) : null,
      containsAnchor: lo.unison || hi.unison, charged: null,
      prevSpanExpected: prev?.spanExpected ?? null, prevSpanPlayed: prev?.spanPlayed ?? null,
      key: this.block ? keyName(this.block.key) : null,
    });
    this.prevSonority = { question: this.questions, spanExpected, spanPlayed };
  }

  stageMoved() {
    const s = this.stage.current;
    this.stageStore.save({ name: s, at: Date.now() });
    // Unannounced: what changes is what you are asked for, and that is heard.
    this.log(`stage: now graded on ${s === 'exact' ? 'the exact note' : s === 'sizing' ? 'size (within two semitones)' : s === 'contour' ? 'direction' : 'the echo game'}`);
  }

  /** You stopped before the end: every note still pending is a miss. */
  abandonResponse({ quiet = false, waited = QUIET_BEATS_BEFORE_NEXT } = {}) {
    let missed = 0;
    const last = this.lastNoteOn?.midi ?? this.anchor;
    for (let gi = this.gi; gi < this.groups.length; gi += 1) {
      const g = this.groups[gi];
      if (g.at === null) g.at = this.callT0 + (g.b + 1) * this.beat; // never started: as if one beat behind
      for (const e of g.notes) {
        if (e.done) continue;
        if (!e.free) {
          this.gradeNote(g, e, last, 0, null, false, { abandoned: true });
          missed += 1;
        }
        e.done = true;
      }
      this.closeGroup(g);
    }
    this.gi = this.groups.length;
    if (missed > 0) this.pitchClean = false;
    if (!quiet || missed > 0) this.log(`  response ended${quiet ? '' : ` after ${waited === 1 ? 'a beat' : `${waited} beats`} of silence`}: ${missed} note${missed === 1 ? '' : 's'} missed`);
    this.completeQuestion();
  }

  /** All groups played. Mark the response done; grade releases and choose the
   *  next question at finalize (so a note still held now is still graded). */
  completeQuestion() {
    this.answered = true;
    this.awaitingFinalize = true;
    // The conversation continues from where your hands actually are: the
    // highest note you PLAYED in the last group, right or wrong (the written
    // note only if you played nothing there).
    const n = this.groups.length;
    // ONLY NOTES HE PLAYED. The top of a group used to fall back to the
    // WRITTEN notes when he played none of them, so an unanswered question
    // moved the anchor onto the note he had been asked for and never touched,
    // and the next call was measured from it while his hand was still where it
    // had been. 42 questions in his history (15 after the 09-13 ruling below),
    // 52% right against 77% -- it is what wrecked the round of 2026-09-24
    // (two calls in a row from notes he never played, 5 of 6 missed). Caleb:
    // "I've been chasing that for weeks but was always too disoriented to
    // reason about it in the moment."
    const top = (grp) => Math.max(...grp.notes.filter((e) => e.played !== null).map((e) => e.played));
    const reached = this.groups.filter((g) => g.notes.some((e) => e.played !== null));
    // TWO HANDS DOWN: a dyad he struck with both notes leaves two anchors,
    // what he played, lower and upper. Anything else leaves one.
    if (n > 0) {
      const struck = this.groups[n - 1].notes.filter((e) => !e.silent && e.played !== null).map((e) => e.played);
      this.hands = this.q.dyad && !this.q.chord && struck.length === 2 ? [Math.min(...struck), Math.max(...struck)] : null;
      // Every note of a dyad or chord, however many of them he struck: those
      // asked and those he played (crossGate, 2026-12-16).
      this.chordNotes = this.q.dyad ? new Set([...this.q.notes.filter((e) => !e.silent).map((e) => e.midi), ...struck]) : null;
      // A place-hand asks for one note, but leaves two hands down.
      if (this.q.handsAfter) this.hands = this.q.handsAfter;
    }
    // Nothing played at all: the hand has not moved, and neither does the anchor.
    if (reached.length > 0 && !this.q.keepAnchor) {
      const k = reached.length;
      this.prevAnchor = k >= 2 ? top(reached[k - 2]) : this.anchor;
      // THE ANCHOR IS THE NOTE UNDER THE HAND. It used to be clamped into the
      // stage's window here, which kept target selection in range and quietly
      // broke that: the call would then be built from a note he was not on,
      // his attempt to start where his hand actually was got eaten by the
      // free-note rule, and he was graded from a note he never found
      // (2026-09-13, anchor pulled to B5 with his hand on F#6, and the next
      // passage opened on B5 -- correctly placed, still lost). Now the hand
      // keeps the anchor and the drill ASKS him to move, which is the only
      // thing that actually puts him there.
      // A correction leaves the anchor hand on its own note, as played.
      const own = this.q.anchorAfter == null ? null
        : this.groups.flatMap((g) => g.notes).find((e) => e.midi === this.q.anchorAfter && e.played !== null);
      const hand = own ? own.played : top(reached[k - 1]);
      const inWindow = this.clampAnchor(hand);
      this.anchor = hand;
      if (inWindow !== hand) this.reanchor = { target: inWindow, forRetry: false, served: false };
    }
    // When the next question starts is decided in tick(): a beat of silence
    // (a round's is fixed and already set).
    if (!(this.q.round && this.q.successor !== null)) this.nextQuestionAt = Infinity;
    if (this.held.size === 0) this.finalizeQuestion();
  }

  /** Record the outcome (now that releases are in) and choose the next
   *  question. Runs when the last note is released, else just before the
   *  next question begins. Kept off the click path so the phrase pick can't
   *  delay a click. */
  finalizeQuestion() {
    if (!this.awaitingFinalize) return;
    this.awaitingFinalize = false;
    const now = this.audio.now;
    // A round answer still held as the next call sounds is held THROUGH it,
    // as a canon is played: its length is not judged.
    if (!(this.q.round && this.q.successor !== null)) for (const [, h] of this.held) this.gradeHold(h, now, true); // still held: never "too long"
    this.held.clear();
    const q = this.q;
    if (q.collect || q.window) {
      if (!this.nextQ) this.nextQ = this.makeQuestion();
      return;
    }
    const clean = this.pitchClean && this.timeClean;
    const wrap = this.wrapReason(q); // read once: the clock must not cross between the window and the end
    // A correction is notes you were just handed: playing them back is not a
    // clean answer, so it neither extends nor breaks the streak. (Passages are
    // no longer earned by it: CADENCE counts element questions instead.)
    // ONE MISS ANYWHERE IN THE WALK AND IT IS DROPPED: no stacking failures,
    // and the retry he never knew was coming simply does not come.
    if (q.recovery && !this.pitchClean && this.recovery) {
      this.recovery = null;
      this.log('  (recovery dropped: back to the drill)');
    }
    if (q.rework && this.rework) this.stepRework(q);
    // Did the hand get there? Read for EVERY placing question. It used to be
    // read only in the dyad branch below, so a melodic placing (the passage
    // starting away from the hand) never counted as landed and always
    // dropped its passage, even when he played the note.
    if (q.placing && this.placing) this.placing.landed = this.pitchClean;
    if (!q.correction) this.streak = this.pitchClean ? this.streak + 1 : 0;
    if (ELEMENT_KINDS.has(q.kind)) this.elements += 1;
    if (TEMPO_KINDS.has(q.kind)) this.stepIntervalTempo(this.pitchClean, this.tempoQuick(q));
    this.noteCadence(); // this answer may have made an interval secure
    // A round call counts on pitch AND its beat (holds are not the game).
    if (q.round) this.roundStep(q, this.groups.every((g) => g.notes.every((e) => e.free || e.silent || (e.played === e.midi && e.inTime))));
    if (q.kind === 'interval') {
      this.reflex.push(this.pitchClean && (this.behind ?? 99) <= ROUND.reflexBeats);
      if (this.reflex.length > ROUND.reflexN) this.reflex.shift();
    }
    if (q.phrase) {
      this.passagesDone += 1;
      const bank = q.phrase.kind === 'mono' ? this.phrases : this.poly;
      const rungs = summarizeRungs(
        this.groups.flatMap((g) => g.notes.map((e) => ({
          expected: e.midi, played: e.played ?? null, free: e.free || e.silent, b: g.b, voice: e.voice, selfCorrected: Boolean(e.selfCorrected),
        }))),
      );
      this.db.passage({
        sessionId: this.sessionId, question: this.questions, phraseId: q.phrase.id, kind: q.phrase.kind, qkind: q.kind,
        bpm: this.bpm, clean, pitchClean: this.pitchClean, ...rungs,
      });
      const timing = this.timing.notes ? `; timing ${this.timing.inTime}/${this.timing.notes} in time${this.timing.holds ? `, ${this.timing.holds} hold${this.timing.holds === 1 ? '' : 's'} off` : ''}` : '';
      if (q.kind === 'variant') {
        // Practice, not a test: nothing moves but the engines' passage cells.
        this.log(`  variant ${this.pitchClean ? 'clean' : 'with errors'}${this.pitchClean ? '' : ` -- ${describeRungs(rungs)}`}${timing}`);
      } else {
        // A RETRY DRIVES THE CORRECTIVE LOOP AND NOTHING ELSE. It is the
        // phrase you just heard, handed back to you seconds later, so getting
        // it right is not evidence that you learned anything -- and it used
        // to be counted as exactly that: a clean retry overwrote the failure's
        // "due tomorrow" with "due in three days" and filled a slot in the
        // promotion window (158 clean retries in the week to 2026-09-11).
        // The retention test is, and always was, tomorrow's first attempt.
        // So: only a first asking moves the spaced-repetition schedule, the
        // promotion window, the length controller and the variant queue.
        // Drill a phrase as often as you like; none of it counts as learning.
        const first = q.kind === 'passage';
        if (first) {
          bank.record(q.phrase.id, this.pitchClean);
          this.recordPolyOutcome(q.phrase.kind, this.pitchClean, rungs.exact, rungs.notes);
          this.updatePassageLength(q.phrase.kind);
        }
        const verdict = this.retryVerdict(q, rungs, bank);
        const tail = this.pitchClean ? (verdict ? ` -- ${verdict}` : '') : ` -- ${describeRungs(rungs)}; ${verdict}`;
        this.log(`  passage ${this.pitchClean ? 'clean' : 'done with errors'} (streak ${this.streak})${tail}${timing}`);
        this.flushPolyMove();
        if (first && this.pitchClean) {
          // Nailed COLD: it comes back in the next block, varied (key, a step,
          // or the mode). Nailed on a retry is not nailed; that phrase is due
          // again tomorrow, which its failed first asking already arranged.
          this.variantQueue.push({ id: q.phrase.id, kind: q.phrase.kind, placed: q.placed, key: q.placed.key ?? null, block: this.blockN });
        }
      }
      // THE PULSE DROPS. After every passage, clean or not, so its arrival
      // never gives the verdict away -- that is the whole reason it follows
      // the ones you nailed. (Unless the session is ending here: WRAP.)
      if (!wrap) this.openWindow(q);
    } else if (q.kind === 'gesture' || q.chain || q.dyad) {
      // An interval chain into its rung record (CHAIN).
      if (q.chain) this.scoreChain(q);
      // A chord into its window of the chord ladder (CHORD_LADDER): every
      // graded tone right, and started within WIDE.reflexBeats.
      if (q.kind === 'chord' && q.chordTones) {
        const tones = this.groups.flatMap((g) => g.notes).filter((e) => e.graded);
        const right = tones.length > 0 && tones.every((e) => e.played === e.midi);
        this.noteChordLadder(q.chordTones === 3 ? 'seventh' : 'triad', right && (this.behind ?? 99) <= WIDE.reflexBeats);
      }
      const timing = this.timing.notes && !this.timeClean ? ` (timing ${this.timing.inTime}/${this.timing.notes})` : '';
      if (timing) this.log(`  ${this.pitchClean ? 'right' : 'wrong'} notes${timing}`);
      // Rung 3 follows a clean departure with both hands still down, once
      // some span is secure at rung 2 (twohandDyad picks among those that fit).
      if (q.kind === 'dyad' && q.regime === 'departure' && this.pitchClean && this.hands && this.twohandOpen()) this.chainDyad = true;
    }
    if (wrap) {
      this.endSession(wrap);
      this.clockCarry = null; // the clock ended it: playing on starts a fresh 20 minutes
      return;
    }
    this.nextQ = this.makeQuestion();
  }

  /** Why the session ends on this answer (WRAP), or null to go on. */
  wrapReason(q) {
    const ms = performance.now() - this.sessionStartedAt;
    if (ms < this.wrap.afterMs || !this.pitchClean) return null;
    if (this.round) return null; // a round finishes first: a call may already be sounding
    const mins = Math.round(this.wrap.afterMs / 60e3);
    if (q.phrase && (q.kind === 'passage' || q.kind === 'retry' || q.kind === 'variant')) return `${mins} minutes: ended on a clean phrase`;
    // Past the grace, any correct answer -- one he actually played, and not
    // notes he was just handed (a correction) or a placing whose passage is
    // still waiting behind it.
    const played = this.groups.some((g) => g.notes.some((e) => e.played !== null));
    // No passages to end on (MONO_PASSAGES_BEFORE_DUO): the grace is for a
    // clean phrase that cannot come, so the 20 minutes end on a correct answer.
    const grace = this.passageKinds().length === 0 ? 0 : this.wrap.graceMs;
    if (ms >= this.wrap.afterMs + grace && played && !q.correction && !q.placing) return `${mins} minutes: ended on a correct answer`;
    return null;
  }

  /**
   * Open the judgment window on the passage that just finished. Every note
   * the player never reached goes on the list, cascade notes included; the
   * ones he CAUGHT in flight are listed but flagged, because they are already
   * measured (attempts.self_corrected) and naming a note you have just played
   * proves nothing.
   */
  openWindow(q) {
    const missed = [];
    // `written`: the note before it IN ITS VOICE AS WRITTEN AND PLACED (the
    // rework's "from"). Usually melodicFrom, but a keyed voice's first note is
    // framed from the anchor, which is not in the music: it has none.
    const lastInVoice = new Map();
    for (const g of this.groups) {
      for (const e of g.notes) {
        const written = lastInVoice.get(e.voice) ?? null;
        lastInVoice.set(e.voice, e.midi);
        if (e.free || e.silent || !e.graded || e.played === e.midi) continue;
        missed.push({ midi: e.midi, played: e.played, from: e.melodicFrom, written, b: g.b, caught: Boolean(e.selfCorrected) });
      }
    }
    missed.sort((x, y) => x.b - y.b);
    this.window = {
      missed,
      clean: this.pitchClean,
      question: this.questions,
      phraseId: q.phrase.id,
      first: q.kind === 'passage',
      // How many remediation asks this passage queued (the last entries of
      // the queue): a rework drops the ones it is about to serve itself.
      remediated: this.remediated,
      sec: Math.max(WINDOW_SEC, WINDOW_BEATS * this.beat),
      bpm: this.bpm,
      pressed: [],
    };
  }

  /**
   * Read the silence. Each note offered is one of four things:
   *   a HIT     -- it really did get past him
   *   an ECHO   -- it is the wrong note he actually PLAYED: given time and
   *                silence he still believes it was right, which is a
   *                representation problem and not a fumble, and it goes to
   *                the confusion tracker at full weight (a passage miss gets
   *                half) because he has now asserted it twice
   *   a CATCH   -- a note he had already gone back for: already measured
   *   a STRAY   -- nothing was wrong there; after a clean passage, a false alarm
   * Offering nothing says "that was clean", which is right or is a miss that
   * went unnoticed. Then the notes he did not name are queued to be served.
   */
  closeWindow(w) {
    const live = w.missed.filter((m) => !m.caught);
    // He is NAMING notes, not playing music: the same pitch offered twice is
    // one offer, and must not score twice in any cell.
    const offered = [...new Set(w.pressed)];
    const named = new Set();
    let hits = 0; let echoes = 0; let strays = 0;
    for (const note of offered) {
      if (w.missed.some((m) => m.caught && m.midi === note)) {
        this.log(`  judged ${name(note)}: you caught that one yourself`);
        continue;
      }
      const hit = live.find((m) => m.midi === note);
      if (hit) {
        hits += 1;
        named.add(note);
        this.log(`  judged ${name(note)}: yes, that one got past you`);
        continue;
      }
      // An echo names the wrong note without excusing it: he still has to
      // hear the right one, so it stays on the list to be served.
      const echo = live.find((m) => m.played === note);
      if (echo) {
        echoes += 1;
        this.log(`  judged ${name(note)}: no -- that is what you played; you still hear it as right (wanted ${name(echo.midi)})`);
        if (echo.from !== null && echo.from !== undefined) this.engine.recordConfusion(echo.midi - echo.from, note - echo.from, 1);
        continue;
      }
      strays += 1;
      this.log(`  judged ${name(note)}: no, nothing was wrong there${w.clean ? ' -- it was clean (false alarm)' : ''}`);
    }
    if (offered.length === 0) {
      this.log(w.clean
        ? '  nothing offered: it was clean (correct)'
        : `  nothing offered: ${live.length} note${live.length === 1 ? '' : 's'} got past you unnoticed`);
    }
    this.db.window({
      sessionId: this.sessionId, question: w.question, phraseId: w.phraseId, passageClean: w.clean,
      missed: live.length, caught: w.missed.length - live.length, pressed: offered.length, hits, echoes, strays,
    });
    // NAMING THE MISS MOVES THE HAND. The anchor is where the passage left
    // his hand, so when that was the wrong note and he has just named the
    // right one, his hand is on the right one now. Left alone, the re-anchor
    // opened on the wrong note -- sounding his error back at him right after
    // he fixed it, and from a key his hand had already left (2026-09-25: C6
    // for C#6, named, then "re-anchor: C6 -> B5"). Only the anchor hand's own
    // miss moves it; a note named in the other hand leaves it where it is.
    for (const note of offered) {
      const m = live.find((x) => x.midi === note && x.played === this.anchor);
      if (m) {
        this.log(`  (hand now on ${name(note)}, the note you named)`);
        this.anchor = note;
        break;
      }
    }
    // Served next: what he never reached, minus what he just named and what
    // he caught in flight. Nothing is played that he has already shown.
    const serve = [];
    for (const m of live) if (!named.has(m.midi) && !serve.includes(m.midi)) serve.push(m.midi);
    // Past the cliff the list of pitches is replaced by the rework (REWORK).
    // Only a FIRST asking spawns one: a retry is already a second look.
    if (w.first && serve.length >= REWORK.minMissed && this.startRework(w)) {
      this.correction = null;
      return;
    }
    // A CORRECTION IS PLAYED IN ONE LINE, BUT THE HANDS ARE STILL TWO. Its
    // last note used to become the anchor whatever hand it belonged to, so a
    // bass note corrected after a named treble miss pulled the anchor down
    // into the other hand and the re-anchor jumped across the keyboard from
    // it (2026-09-26: D#5 named, C4 corrected, then "re-anchor: C4 -> C#5
    // (+13)"). Only the anchor hand's own miss, if it is served, moves it.
    const own = live.find((m) => m.played === this.anchor && serve.includes(m.midi));
    this.correction = serve.length ? { notes: serve, bpm: w.bpm, anchorAfter: own ? own.midi : null } : null;
  }

  /**
   * THE REWORK STARTS (REWORK): the intervals the passage missed, each from
   * the written note before it in its voice, as placed. Every missed graded
   * note counts -- one he caught, or named in the window, was still missed
   * in the line. Returns false when none has a written note before it (a
   * voice's first notes only), and the ordinary correction stands.
   */
  startRework(w) {
    const items = [];
    for (const m of w.missed) {
      if (m.written === null || m.written === undefined) continue;
      const iv = m.midi - m.written;
      // A unison is not an interval; past two octaves is no skill on either ladder.
      if (iv === 0 || Math.abs(iv) > 24 || items.some((it) => it.iv === iv)) continue;
      items.push({ iv, from: m.written, to: m.midi });
      if (items.length >= REWORK.maxIntervals) break;
    }
    if (!items.length) return false;
    // The retry that retryVerdict just queued does not happen (see REWORK).
    this.retry = null;
    // NO DOUBLE-SERVING: the remediation asks THIS passage queued for an
    // interval the rework is about to ask three times are dropped. Others
    // stay (a missed interval past maxIntervals, an earlier passage's).
    const mine = this.remediationQueue.splice(this.remediationQueue.length - (w.remediated ?? 0));
    const reworked = new Set(items.map((it) => simpleOf(it.iv)));
    const kept = mine.filter((iv) => !reworked.has(iv));
    this.remediationQueue.push(...kept);
    this.rework = { items, i: 0, step: 0, used: [pcOf(items[0].from)], reanchored: false, reanchorTo: null, phraseId: w.phraseId };
    const dropped = mine.length - kept.length;
    this.log(`  reworking the missed interval${items.length === 1 ? '' : 's'}: ${items.map((it) => `${signed(it.iv)} (${name(it.from)} -> ${name(it.to)})`).join(', ')} -- as missed, then two other keys (no retry${dropped ? `; ${dropped} remediation ask${dropped === 1 ? '' : 's'} folded in` : ''})`);
    return true;
  }

  /**
   * The rework's next ask, or the re-anchor in front of it; null once it is
   * done (the drill carries on). A re-anchor it served is read first: missed,
   * it is never asked twice -- the interval is asked from wherever the hand
   * is (as missed), or from the hand if it qualifies (another key), else that
   * ask is skipped.
   */
  reworkQuestion() {
    // Read from the rework's own record (`reanchorTo`), not from
    // this.reanchor: completeQuestion overwrites that with a window re-anchor
    // when the note he landed on is outside the stage's window.
    if (this.reanchor?.forRework) this.reanchor = null;
    const r = this.rework;
    if (!r) return null;
    let missedReanchor = false;
    if (r.reanchorTo !== null && r.reanchorTo !== undefined) {
      missedReanchor = this.anchor !== r.reanchorTo;
      if (missedReanchor) this.log(`  (re-anchor missed: asking it from where the hand is, ${name(this.anchor)})`);
      r.reanchorTo = null;
    }
    // A window re-anchor the passage left pending is the rework's to make:
    // every ask places the hand itself. Re-read at the end (below).
    if (this.reanchor && !this.reanchor.served) this.reanchor = null;
    while (r.i < r.items.length) {
      const it = r.items[r.i];
      if (r.step >= REWORK.asks) {
        r.i += 1;
        r.step = 0;
        r.reanchored = false;
        if (r.i < r.items.length) r.used = [pcOf(r.items[r.i].from)];
        continue;
      }
      const q = this.reworkAsk(it, r, missedReanchor);
      if (q) return q;
      r.step += 1; // skipped: nothing fits
      r.reanchored = false;
      missedReanchor = false;
    }
    this.rework = null;
    this.log('  (rework done: back to the drill)');
    const inWindow = this.clampAnchor(this.anchor);
    if (inWindow !== this.anchor) this.reanchor = { target: inWindow, forRetry: false, served: false };
    return null;
  }

  /** One ask of the rework (or the re-anchor that puts the hand on its start); null = skip it. */
  reworkAsk(it, r, missedReanchor) {
    const STEPS = ['as missed', 'another key', 'a third key'];
    const entry = this.entryLevel() && this.block ? this.block.key : null;
    const inKey = (m) => !entry || diatonicIn(m, entry);
    const onKeys = (s) => s >= this.lo && s <= this.hi && s + it.iv >= this.lo && s + it.iv <= this.hi;
    const ok = (s) => onKeys(s) && inKey(s) && inKey(s + it.iv) && (r.step === 0 || !r.used.includes(pcOf(s)));
    let start = null;
    if (r.step === 0) {
      // AS MISSED: from the written note, as placed -- the hand goes there first.
      if (this.anchor !== it.from && !r.reanchored) return this.reworkReanchor(r, it.from);
      // On it, or the re-anchor missed: from wherever the hand is.
      if (ok(this.anchor)) start = this.anchor;
    } else if (ok(this.anchor)) {
      start = this.anchor; // the note under the hand: no navigation needed
    } else if (!r.reanchored && !missedReanchor) {
      // The nearest start that qualifies, inside the stage's window when one
      // does (where every other question lives), else anywhere on the keys.
      const w = this.win;
      const inWin = (s) => s >= w.lo && s <= w.hi && s + it.iv >= w.lo && s + it.iv <= w.hi;
      const mid = this.homeMidi();
      for (const want of [(s) => ok(s) && inWin(s), ok]) {
        for (let d = 1; d <= this.hi - this.lo && start === null; d += 1) {
          // inward first: of two at the same distance, the one toward the middle
          const both = [this.anchor + d, this.anchor - d].sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid));
          start = both.find(want) ?? null;
        }
        if (start !== null) break;
      }
      if (start !== null) return this.reworkReanchor(r, start);
    }
    if (start === null) {
      this.log(`  (rework ${r.step + 1}/${REWORK.asks} of ${signed(it.iv)} skipped: no start ${entry ? `in ${keyName(entry)} ` : ''}fits from ${name(this.anchor)})`);
      return null;
    }
    const target = start + it.iv;
    const prev = this.prevAnchor === null ? null : this.idx(this.prevAnchor);
    // Framed like remediation: scope 'interval', the interval's own record.
    this.engine.ask(it.iv, this.idx(start), prev);
    const q = this.intervalQuestion('rework', target);
    q.rework = true;
    q.reworkStart = start;
    q.label = `rework ${r.step + 1}/${REWORK.asks} (${STEPS[r.step]}): ${name(start)} -> ? (${signed(it.iv)}${q.compound ? ', compound' : ''})${r.items.length > 1 ? ` -- interval ${r.i + 1} of ${r.items.length}` : ''}`;
    return q;
  }

  /** Put the hand on a rework ask's start: the ordinary re-anchor, read back in reworkQuestion. */
  reworkReanchor(r, target) {
    r.reanchored = true;
    r.reanchorTo = target;
    this.reanchor = { target, forRetry: false, forRework: true, served: true };
    return this.reanchorQuestion(target);
  }

  /** A rework ask was answered (right or not -- it is asked once): on to the next. */
  stepRework(q) {
    const r = this.rework;
    r.used.push(pcOf(q.reworkStart));
    r.step += 1;
    r.reanchored = false;
  }

  /**
   * THE CORRECTIVE LOOP. A failed passage comes straight back, in the same
   * key: hearing the call again right after missing it says both that you
   * missed and what it actually sounds like, and the retry is the chance to
   * use that. THAT IS THE WHOLE OF THE FEEDBACK -- no sound says "wrong",
   * because the phrase coming back already did. It keeps coming back
   * while the rungs say you are getting closer (rungScore), up to
   * RETRY_MAX_TRIES attempts in all; nailing it is the reward -- you move on.
   * No closer, or out of tries, means it is too hard just yet: the phrase
   * rests (PhraseBank.rest) instead of being hammered. Returns the log verdict.
   */
  retryVerdict(q, rungs, bank) {
    const score = rungScore(rungs);
    const loop = q.kind === 'retry' ? this.retry ?? { tries: 1, score: -1 } : null;
    if (this.pitchClean) {
      this.retry = null;
      return loop ? `nailed on try ${loop.tries + 1}` : '';
    }
    if (!loop) {
      this.retry = { id: q.phrase.id, kind: q.phrase.kind, tries: 1, score, placed: q.placed };
      return 'again';
    }
    const tries = loop.tries + 1;
    if (tries < RETRY_MAX_TRIES && score > loop.score + 1e-9) {
      this.retry = { ...loop, tries, score };
      return `try ${tries}, closer, again`;
    }
    this.retry = null;
    bank.rest(q.phrase.id, TOO_HARD_REST_MS);
    return tries >= RETRY_MAX_TRIES ? `try ${tries} of ${RETRY_MAX_TRIES}, resting it` : `try ${tries}, no closer, resting it`;
  }
}

export function name(midi) {
  return `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}
function signed(n) {
  return n > 0 ? `+${n}` : `${n}`;
}
function pcOf(midi) {
  return ((midi % 12) + 12) % 12;
}
const INTERVAL_NAMES = ['unison', 'm2', 'M2', 'm3', 'M3', 'P4', 'tritone', 'P5', 'm6', 'M6', 'm7', 'M7', 'octave'];
function intervalName(semitones) {
  const w = Math.abs(semitones);
  if (w <= 12) return INTERVAL_NAMES[w];
  const simple = simpleOf(w);
  return `${INTERVAL_NAMES[simple]} + 8ve${w - simple > 12 ? 's' : ''}`;
}
export { TIER_WIDTHS, WARMUP_QUESTIONS };

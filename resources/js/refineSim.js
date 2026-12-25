// Refine simulation on the client's rate table. Rules, as the client applies them:
//   success: +1 level; failure by `fail`: 0 stays, 2 destroyed, 3 destroyed if the item has a grade (G/DG/XG),
//   otherwise drops to +(target - fp); a rune stone adds its % for its gem, only on tries for +4 and up.
// Cash items follow the refine table's limits and their own description (parseCash).

export const RUNE_FEE = 10000;

export const bestRune = (runes, gem) => (runes ?? []).filter(r => r.gem === gem).reduce((a, r) => (r.add > (a?.add ?? 0) ? r : a), null);

// useRune: true = best rune for the gem, or an array of picked rune ids (the one matching the gem is used)
export function rateAt(levels, runes, next, useRune) {
    const row = levels[next - 1];
    const pool = useRune === true ? runes : Array.isArray(useRune) ? (runes ?? []).filter(r => useRune.includes(r.i)) : [];
    const rune = next >= 4 ? bestRune(pool, row.gem) : null;
    return { row, rune, p: Math.min(100, row.p + (rune?.add ?? 0)) };
}

// level after a failed try for `next`; -1 = destroyed
export function failTo(row, next, graded) {
    if (row.fail === 0) return next - 1;
    if (row.fail === 2 || (row.fail === 3 && graded)) return -1;
    return Math.max(0, next - row.fp);
}

// Cash item rules. Where the window takes it comes from the client's refine table (codex): k = refine kinds,
// lo/hi = current-level range, sp = 0 normal items only / 1 special items only / 3 both. What it does comes from the
// item's Miriel description (d), else the table's own line for it (text):
//   sure          100% success
//   keep | to     a failure keeps the level / drops to +to; save = chance it works
//   nexts         the tries it covers (Refining Potion: tries for +7 and +8)
//   onlyBreak     only stops the item breaking; taken from +7 (G / DG / XG) / +8 (normal), as the window says
// null when the text describes none of these
// player report (2026-12-26): both Albereo's Refining Potions work on tries for +7 to +9; the item text says +7 or +8
const PLAYER = { 8028: { nexts: [7, 8, 9] }, 8194: { nexts: [7, 8, 9] } };
export function parseCash({ i, d, text, k, lo = -1, hi = -1, sp = 0 } = {}) {
    const t = `${d ?? ''} ${text ?? ''}`;
    const c = { kinds: k ?? null, sp, range: lo >= 0 ? [lo, hi] : null };
    if (/100% (?:refine )?success|success is 100%/i.test(t)) return { ...c, sure: true };
    const nexts = /when the \+(\d+) or \+(\d+) refine is failed/i.exec(t);
    if (nexts) c.nexts = [+nexts[1], +nexts[2]];
    if (/will not downgrade|keeps? (?:its |the )?(?:refine )?level/i.test(t)) c.keep = true;
    else {
        const to = /(?:downgraded (?:only )?to (?:refine level )?|dropping to |drops? to )\+(\d+)/i.exec(t);
        if (!to) return null;
        c.to = +to[1];
    }
    const save = /(\d+)% (?:possibility|chance)|by (\d+)%|has a (\d+)% (?:chance )?of/i.exec(t);
    c.save = save ? +(save[1] ?? save[2] ?? save[3]) / 100 : 1;
    if (PLAYER[i]) Object.assign(c, PLAYER[i], { player: true });
    if (!c.range && !c.nexts) c.onlyBreak = true;
    return c;
}

// lowest current level the window accepts a break guard at
export const guardFrom = graded => (graded ? 7 : 8);

// does the window take this cash item for a try from +lv? ctx: { graded, special (on the special-items list), kind }
export function cashOk(c, lv, { graded = false, special = false, kind = '1' } = {}) {
    if (!c) return false;
    if (c.kinds && !c.kinds.includes(+kind)) return false;
    if ((c.sp === 0 && special) || (c.sp === 1 && !special)) return false;
    if (c.range) return lv >= c.range[0] && lv <= c.range[1];
    if (c.nexts) return c.nexts.includes(lv + 1);
    return lv >= guardFrom(graded);
}

// one try from +lv: { ok, to (-1 = destroyed), p, gem, rune, cash (item spent), saved (the item changed the outcome) }
// opts: { graded, special, kind, rune, cash }; rate: the precomputed rateAt() for lv + 1
export function step(levels, runes, lv, { graded = false, special = false, kind = '1', rune = false, cash = null } = {}, rng = Math.random, rate = rateAt(levels, runes, lv + 1, rune)) {
    const next = lv + 1;
    const { row, rune: r } = rate;
    const c = cashOk(cash, lv, { graded, special, kind }) ? cash : null;
    const p = c?.sure ? 100 : rate.p;
    if (rng() * 100 < p) return { ok: true, to: next, p, gem: row.gem, rune: r, cash: !!c, saved: false };
    let to = failTo(row, next, graded), saved = false;
    if (c && !(c.onlyBreak && to >= 0) && rng() < c.save) {
        const t = c.keep ? lv : Math.min(lv, c.to);
        if (t > to) [to, saved] = [t, true];
    }
    return { ok: false, to, p, gem: row.gem, rune: r, cash: !!c, saved };
}

export function runOnce(levels, runes, { from, to, ...opts }, rng = Math.random, withLog = false, maxTries = 5000) {
    let lv = from, tries = 0, runesUsed = 0, guards = 0;
    const gems = {}, log = [], rates = levels.map((_, i) => rateAt(levels, runes, i + 1, opts.rune));
    while (lv < to && tries < maxTries) {
        const s = step(levels, runes, lv, opts, rng, rates[lv]);
        tries++;
        gems[s.gem] = (gems[s.gem] ?? 0) + 1;
        if (s.rune) runesUsed++;
        if (s.cash) guards++;
        if (withLog) log.push({ from: lv, to: s.to, ok: s.ok, p: s.p, broke: s.to < 0, saved: s.saved });
        if (s.to < 0) return { ok: false, broke: true, tries, gems, runes: runesUsed, guards, log };
        lv = s.to;
    }
    return { ok: lv >= to, broke: false, tries, gems, runes: runesUsed, guards, log };
}

// budget: total tries before it stops early (a guard that never lets the item break makes every run long); n = runs done
export function simulate(levels, runes, opts, runs = 20000, rng = Math.random, budget = 10_000_000) {
    let ok = 0, broke = 0, tries = 0, runesUsed = 0, guards = 0, triesOk = 0, n = 0;
    const gems = {};
    while (n < runs && tries < budget) {
        n++;
        const r = runOnce(levels, runes, opts, rng);
        if (r.ok) { ok++; triesOk += r.tries; }
        if (r.broke) broke++;
        tries += r.tries;
        runesUsed += r.runes;
        guards += r.guards;
        for (const [g, c] of Object.entries(r.gems)) gems[g] = (gems[g] ?? 0) + c;
    }
    return {
        n, ok: (ok / n) * 100, broke: (broke / n) * 100, stuck: ((n - ok - broke) / n) * 100, tries: tries / n, triesOk: ok ? triesOk / ok : null,
        runes: runesUsed / n, guards: guards / n, gems: Object.entries(gems).map(([g, c]) => [+g, c / n]),
    };
}

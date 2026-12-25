// Refine simulation on the client's rate table. Rules, as the client applies them:
//   success: +1 level; failure by `fail`: 0 stays, 2 destroyed, 3 destroyed if the item has a grade (G/DG/XG),
//   otherwise drops to +(target - fp); a rune stone adds its % for its gem, only on tries for +4 and up.
// Protection items follow their own description text and the window's rule: G items from +7, normal items from +8.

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

// protection item text -> { keep } or { to, save } (save = chance it works); null when the text isn't a failure guard
export function parseGuard(text) {
    if (/keep refine level/i.test(text ?? '')) return { keep: true, save: 1 };
    const to = /drop to \+(\d+)/i.exec(text ?? '');
    if (!to) return null;
    const save = /(\d+)% (?:chance|of)/i.exec(text);
    return { to: +to[1], save: save ? +save[1] / 100 : 1 };
}

// lowest current level the window accepts a protection item at
export const guardFrom = graded => (graded ? 7 : 8);

// one try from +lv: { ok, to (-1 = destroyed), p, gem, rune, guard (item spent), saved (the item changed the outcome) }
// rate: the precomputed rateAt() for lv + 1 (runOnce passes it so long runs don't rebuild it every try)
export function step(levels, runes, lv, { graded = false, rune = false, guard = null } = {}, rng = Math.random, rate = rateAt(levels, runes, lv + 1, rune)) {
    const next = lv + 1;
    const { row, rune: r, p } = rate;
    const g = guard && lv >= guardFrom(graded) ? guard : null;
    if (rng() * 100 < p) return { ok: true, to: next, p, gem: row.gem, rune: r, guard: !!g, saved: false };
    let to = failTo(row, next, graded), saved = false;
    if (g && rng() < g.save) {
        const t = g.keep ? lv : Math.min(lv, g.to);
        if (t > to) [to, saved] = [t, true];
    }
    return { ok: false, to, p, gem: row.gem, rune: r, guard: !!g, saved };
}

export function runOnce(levels, runes, { from, to, ...opts }, rng = Math.random, withLog = false, maxTries = 5000) {
    let lv = from, tries = 0, runesUsed = 0, guards = 0;
    const gems = {}, log = [], rates = levels.map((_, i) => rateAt(levels, runes, i + 1, opts.rune));
    while (lv < to && tries < maxTries) {
        const s = step(levels, runes, lv, opts, rng, rates[lv]);
        tries++;
        gems[s.gem] = (gems[s.gem] ?? 0) + 1;
        if (s.rune) runesUsed++;
        if (s.guard) guards++;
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

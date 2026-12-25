// Refine simulation on the client's rate table. Rules, as the client applies them:
//   success: +1 level; failure by `fail`: 0 stays, 2 destroyed, 3 destroyed if the item has a grade (G/DG/XG),
//   otherwise drops to +(target - fp); a rune stone adds its % for its gem, only on tries for +4 and up.

export const bestRune = (runes, gem) => (runes ?? []).filter(r => r.gem === gem).reduce((a, r) => (r.add > (a?.add ?? 0) ? r : a), null);

export function rateAt(levels, runes, next, useRune) {
    const row = levels[next - 1];
    const rune = useRune && next >= 4 ? bestRune(runes, row.gem) : null;
    return { row, rune, p: Math.min(100, row.p + (rune?.add ?? 0)) };
}

// level after a failed try for `next`; -1 = destroyed
export function failTo(row, next, graded) {
    if (row.fail === 0) return next - 1;
    if (row.fail === 2 || (row.fail === 3 && graded)) return -1;
    return Math.max(0, next - row.fp);
}

export function runOnce(levels, runes, { from, to, graded = false, rune = false }, rng = Math.random, withLog = false, maxTries = 5000) {
    let lv = from, tries = 0, runesUsed = 0;
    const gems = {}, log = [];
    while (lv < to && tries < maxTries) {
        const next = lv + 1;
        const { row, rune: r, p } = rateAt(levels, runes, next, rune);
        tries++;
        gems[row.gem] = (gems[row.gem] ?? 0) + 1;
        if (r) runesUsed++;
        if (rng() * 100 < p) {
            if (withLog) log.push({ from: lv, to: next, ok: true, p });
            lv = next;
        } else {
            const back = failTo(row, next, graded);
            if (withLog) log.push({ from: lv, to: back, ok: false, p, broke: back < 0 });
            if (back < 0) return { ok: false, broke: true, tries, gems, runes: runesUsed, log };
            lv = back;
        }
    }
    return { ok: lv >= to, broke: false, tries, gems, runes: runesUsed, log };
}

export function simulate(levels, runes, opts, n = 20000, rng = Math.random) {
    let ok = 0, broke = 0, tries = 0, runesUsed = 0, triesOk = 0;
    const gems = {};
    for (let k = 0; k < n; k++) {
        const r = runOnce(levels, runes, opts, rng);
        if (r.ok) { ok++; triesOk += r.tries; }
        if (r.broke) broke++;
        tries += r.tries;
        runesUsed += r.runes;
        for (const [g, c] of Object.entries(r.gems)) gems[g] = (gems[g] ?? 0) + c;
    }
    return {
        ok: (ok / n) * 100, broke: (broke / n) * 100, tries: tries / n, triesOk: ok ? triesOk / ok : null,
        runes: runesUsed / n, gems: Object.entries(gems).map(([g, c]) => [+g, c / n]),
    };
}

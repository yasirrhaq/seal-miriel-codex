import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runOnce, simulate, failTo, rateAt } from '../../resources/js/refineSim.js';

const data = JSON.parse(readFileSync(new URL('../../public/data/refine.json', import.meta.url), 'utf8'));
const gem = data.levels['1']; // gem refine: +1..3 100%, +7 fail drops (fp 3), +8 mode 3, +9.. destroyed
// deterministic RNG for the sampled checks
const seeded = seed => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

test('100% levels always succeed in one try each', () => {
    const r = runOnce(gem, data.runes, { from: 0, to: 3 });
    assert.equal(r.ok, true);
    assert.equal(r.tries, 3);
});

test('failure outcomes follow the table', () => {
    assert.equal(failTo(gem[6], 7, false), 4);   // +7 fails -> drops to +7-3
    assert.equal(failTo(gem[7], 8, false), 3);   // +8, normal item -> +8-5
    assert.equal(failTo(gem[7], 8, true), -1);   // +8, graded item -> destroyed
    assert.equal(failTo(gem[8], 9, false), -1);  // +9 -> destroyed
    assert.equal(failTo(gem[3], 4, false), 3);   // +4 fail keeps +3
});

test('rune bonus only from +4 and capped at 100%', () => {
    assert.equal(rateAt(gem, data.runes, 3, true).p, 100);
    assert.equal(rateAt(gem, data.runes, 4, true).p, 90); // ruby 70% + best ruby rune 20%
    assert.equal(rateAt(gem, data.runes, 4, false).p, 70);
});

// a try for +N uses the +N row: +7 -> +8 is the 36% row whose failure destroys graded items
test('single risky step matches its rate: +7 -> +8 on a graded item is 36%', () => {
    const s = simulate(gem, data.runes, { from: 7, to: 8, graded: true }, 40000, seeded(7));
    assert.ok(Math.abs(s.ok - 36) < 1, `got ${s.ok}`);
    assert.ok(Math.abs(s.broke - 64) < 1, `got ${s.broke}`);
});

test('+9 -> +10 succeeds at the +10 rate (15%) and otherwise breaks', () => {
    const s = simulate(gem, data.runes, { from: 9, to: 10 }, 40000, seeded(11));
    assert.ok(Math.abs(s.ok - 15) < 1, `got ${s.ok}`);
    assert.ok(Math.abs(s.broke - 85) < 1, `got ${s.broke}`);
});

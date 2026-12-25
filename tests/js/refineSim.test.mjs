import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runOnce, simulate, failTo, rateAt, parseCash, cashOk, step } from '../../resources/js/refineSim.js';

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

const cash = id => parseCash(data.helpers.find(h => h.i === id));

test('cash items: limits from the refine table, effect from the description', () => {
    assert.deepEqual(cash(8027), { kinds: [1, 2], sp: 0, range: null, to: 7, save: 0.7, onlyBreak: true });  // Toolbox 1
    assert.deepEqual(cash(8028), { kinds: [1, 2], sp: 0, range: null, nexts: [7, 8, 9], to: 5, save: 1, player: true }); // Refining Potion
    assert.deepEqual(cash(13277), { kinds: [1, 2, 4], sp: 1, range: null, to: 6, save: 1, onlyBreak: true }); // Special Toolbox 2
    assert.deepEqual(cash(15583), { kinds: [1, 2], sp: 0, range: [3, 5], sure: true });                     // Blessed Ruby
    assert.equal(cash(25270).sp, 3);                                                                       // Transcendence: any item
    assert.equal(data.helpers.some(h => h.i === 28279), false); // "ITEM RUSAK" in Miriel: not the codex item, left out
});

test('the window takes a cash item only where the table allows', () => {
    assert.equal(cashOk(cash(8046), 8, {}), true);                   // Toolbox 2 on a normal item
    assert.equal(cashOk(cash(8046), 8, { special: true }), false);   // ... not on a special item
    assert.equal(cashOk(cash(13277), 8, { special: true }), true);   // Special Toolbox 2: special items only
    assert.equal(cashOk(cash(13277), 8, {}), false);
    assert.equal(cashOk(cash(8046), 7, { graded: false }), false);   // break guard: normal items from +8
    assert.equal(cashOk(cash(8046), 7, { graded: true }), true);     // G / DG / XG from +7
    assert.equal(cashOk(cash(8028), 6, {}), true);                   // potion: try for +7
    assert.equal(cashOk(cash(8028), 8, {}), true);                   // ... and +9 (player report)
    assert.equal(cashOk(cash(8028), 9, {}), false);                  // ... not for +10
    assert.deepEqual(cash(8194).nexts, [7, 8, 9]);                   // [Event] potion: same
    assert.equal(cashOk(cash(15583), 4, {}), true);                  // Blessed Ruby: +3 to +5
    assert.equal(cashOk(cash(15583), 6, {}), false);
    assert.equal(cashOk(cash(25270), 4, { special: true }), true);   // Transcendence: special too
    assert.equal(cashOk(cash(8046), 8, { kind: '4' }), false);       // refine kinds from the table
});

test('cash items change the try the way their text says', () => {
    const fail = () => 0.99; // every try fails, every save roll works
    assert.equal(step(gem, data.runes, 8, { cash: cash(8046) }, fail).to, 7);   // +9 would break -> +7
    assert.equal(step(gem, data.runes, 6, { cash: cash(8028) }, fail).to, 5);   // +7 fail drops to +4 -> +5
    assert.equal(step(gem, data.runes, 7, { cash: cash(8046) }, fail).to, 3);   // normal +7: not taken yet
    assert.equal(step(gem, data.runes, 5, { cash: cash(15583) }, fail).ok, true); // blessed ruby: 100%
    assert.equal(step(gem, data.runes, 8, { cash: cash(8046), special: true }, fail).to, -1); // special item: Toolbox 2 not taken
});

test('picked rune ids only apply to their own gem', () => {
    assert.equal(rateAt(gem, data.runes, 4, [3693]).p, 75);  // ruby +5
    assert.equal(rateAt(gem, data.runes, 7, [3693]).p, 40);  // diamond row: ruby rune ignored
    assert.equal(rateAt(gem, data.runes, 7, [3693, 3696]).p, 60);
});

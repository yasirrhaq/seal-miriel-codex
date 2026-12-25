<script setup>
import { ref, reactive, computed, onBeforeUnmount } from 'vue';
import { db, idx, fmt, matches } from '../data.js';
import { RUNE_FEE, rateAt, failTo, parseGuard, guardFrom, step, simulate as simulateRuns } from '../refineSim.js';
import Ref from './Ref.vue';
import Thumb from './Thumb.vue';

// The client's ITEM UPGRADE window on the codex rate table: item + gem + protection slot, rune stones, OK / Cancel.
// The rules live in refineSim.js (tested in tests/js).
const props = defineProps({ levels: Array, runes: Array, helpers: Array });
const N = 20000;
const LOG_MAX = 200;
const MAX_AUTO = 100000;
const EQUIP = new Set(['Weapon', 'Armor', 'Accessory']);
const GRADED = /\.(G|DG|XG)$/i;
const maxLv = computed(() => props.levels.length);

// equipment picker (optional: without one the window works as plain gear)
const q = ref('');
const gear = ref(null);
const hits = computed(() => (q.value.trim().length < 2 ? [] : db.items.filter(r => EQUIP.has(r.c) && matches(r, q.value.trim())).slice(0, 8)));
const s = reactive({ from: 0, to: maxLv.value, graded: false, guard: 0 });
const pick = row => {
    gear.value = row;
    s.graded = GRADED.test(row.n);
    q.value = '';
    reset();
};

// protection items: only those whose text says what a failure keeps
const guards = computed(() => (props.helpers ?? []).map(h => ({ ...h, g: parseGuard(h.text), row: idx.items.get(h.i) })).filter(h => h.g && h.row));
const guardItem = computed(() => guards.value.find(h => h.i === +s.guard) ?? null);

// one picked rune per gem
const runeSel = ref([]);
const toggleRune = r => {
    const others = runeSel.value.filter(id => props.runes.find(x => x.i === id)?.gem !== r.gem);
    runeSel.value = runeSel.value.includes(r.i) ? others : [...others, r.i];
};
const opts = () => ({ graded: s.graded, rune: runeSel.value, guard: guardItem.value?.g ?? null });

// the window's state: current level, destroyed, running tally and history
const lv = ref(0);
const broken = ref(false);
const busy = ref(false);
const last = ref(null);
const log = ref([]);
const newTally = () => ({ tries: 0, ok: 0, fail: 0, gems: {}, runes: 0, guards: 0 });
const tally = ref(newTally());
const stats = ref(null);
const done = computed(() => broken.value || lv.value >= maxLv.value);
const cur = computed(() => (done.value ? null : rateAt(props.levels, props.runes, lv.value + 1, runeSel.value)));
// a rune can be set any time; it counts only on tries for +4 and up with its own gem
const runeNow = r => !done.value && lv.value >= 3 && cur.value?.row.gem === r.gem;
const guardOn = computed(() => !!guardItem.value && lv.value >= guardFrom(s.graded));

function failText(level) {
    const row = props.levels[level];
    const t = failTo(row, level + 1, s.graded);
    const base = t < 0 ? 'item destroyed' : t === level ? 'level stays' : `drops to +${t}`;
    const g = guardItem.value?.g;
    if (!g || level < guardFrom(s.graded)) return base;
    const kept = g.keep ? level : Math.min(level, g.to);
    if (kept <= t) return base;
    return `${base}; with ${guardItem.value.row.n}: ${kept === level ? 'level stays' : `drops to +${kept}`}${g.save < 1 ? ` (${Math.round(g.save * 100)}% of the time)` : ''}`;
}

function apply(r) {
    const t = tally.value, from = lv.value;
    t.tries++;
    t.gems[r.gem] = (t.gems[r.gem] ?? 0) + 1;
    if (r.rune) t.runes++;
    if (r.guard) t.guards++;
    r.ok ? t.ok++ : t.fail++;
    if (r.to < 0) broken.value = true;
    else lv.value = r.to;
    const res = r.ok ? 'ok' : r.saved ? 'keep' : 'bad';
    const text = r.ok ? `Success: +${lv.value}` : broken.value ? 'Failed: item destroyed'
        : r.saved ? `Failed: saved by ${guardItem.value.row.n} at +${lv.value}` : `Failed: ${lv.value === from ? `stays at +${from}` : `drops to +${lv.value}`}`;
    last.value = { res, text };
    log.value.unshift({ n: t.tries, from, p: r.p, res, text });
    if (log.value.length > LOG_MAX) log.value.length = LOG_MAX;
}

let timer = 0;
function tryOnce() {
    if (done.value || busy.value) return;
    busy.value = true;
    last.value = null;
    const wait = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650;
    timer = setTimeout(() => {
        apply(step(props.levels, props.runes, lv.value, opts()));
        busy.value = false;
    }, wait);
}
// shortcut: stops after MAX_AUTO tries (a guard that never lets the item break can take that long for +12)
function toTarget() {
    const o = opts();
    for (let i = 0; i < MAX_AUTO && !broken.value && lv.value < +s.to; i++) apply(step(props.levels, props.runes, lv.value, o));
}
function reset() {
    clearTimeout(timer);
    busy.value = broken.value = false;
    s.from = Math.min(+s.from, maxLv.value - 1);
    if (+s.to <= +s.from) s.to = +s.from + 1;
    lv.value = +s.from;
    tally.value = newTally();
    log.value = [];
    last.value = stats.value = null;
}
onBeforeUnmount(() => clearTimeout(timer));
const simulate = () => (stats.value = simulateRuns(props.levels, props.runes, { from: +s.from, to: +s.to, ...opts() }, N));
const gemsOf = m => Object.entries(m).map(([g, k]) => [+g, k]);
const one = v => fmt(Math.round(v * 10) / 10);
const pct = v => `${v.toFixed(v < 1 ? 2 : 1)}%`;
</script>

<template>
    <div class="rsim">
        <div class="rs-left">
            <form class="picker rs-pick" role="search" @submit.prevent="hits[0] && pick(hits[0])">
                <label class="rs-lab"><span>Equipment</span>
                    <input v-model="q" type="search" placeholder="Search a weapon or armor (optional)" aria-label="Search equipment">
                </label>
                <ul v-if="hits.length" class="suggest" role="listbox">
                    <li v-for="h in hits" :key="h.i"><button type="button" @click="pick(h)"><Thumb type="items" :row="h" :size="24" /> {{ h.n }} <small>{{ h.s ?? h.c }}<template v-if="h.lv"> · Lv {{ h.lv }}</template></small></button></li>
                </ul>
                <p v-if="gear" class="note"><Ref type="items" :id="gear.i" /> {{ s.graded ? 'Has a grade: a failure from +8 destroys it.' : 'Normal item: a failure from +9 destroys it.' }}</p>
            </form>
            <div class="rs-range">
                <label class="rs-lab"><span>From</span><select v-model.number="s.from" @change="reset"><option v-for="n in maxLv" :key="n" :value="n - 1">+{{ n - 1 }}</option></select></label>
                <label class="rs-lab"><span>Target</span><select v-model.number="s.to" @change="reset"><option v-for="n in maxLv" :key="n" :value="n" :disabled="n <= s.from">+{{ n }}</option></select></label>
            </div>
            <label class="check"><input v-model="s.graded" type="checkbox" @change="reset"> Item has a grade (G / DG / XG)</label>

            <section class="upg" aria-label="Item upgrade">
                <h3 class="upg-title">Item upgrade</h3>
                <div class="upg-tray">
                    <div class="upg-pair">
                        <div class="upg-cell">
                            <div class="upg-slot" :class="{ broken, pop: last }" :title="gear?.n ?? 'Gear'">
                                <Thumb v-if="gear" type="items" :row="gear" :size="44" />
                                <span v-else class="upg-ph" aria-hidden="true">⚔</span>
                                <b class="upg-lv">{{ broken ? '✖' : `+${lv}` }}</b>
                            </div>
                            <span class="upg-cap">Item</span>
                        </div>
                        <span class="upg-plus" aria-hidden="true">+</span>
                        <div class="upg-cell">
                            <div class="upg-slot" :title="cur ? idx.items.get(cur.row.gem)?.n : ''">
                                <Thumb v-if="cur" type="items" :row="idx.items.get(cur.row.gem)" :size="44" />
                            </div>
                            <span class="upg-cap">Gem</span>
                        </div>
                    </div>
                    <div class="upg-cell">
                        <label class="upg-slot cash" :class="{ off: guardItem && !guardOn }" :title="guardItem?.row.n ?? 'Protection item (empty)'">
                            <Thumb v-if="guardItem" type="items" :row="guardItem.row" :size="44" />
                            <span v-else class="upg-ph" aria-hidden="true">＋</span>
                            <select v-model.number="s.guard" aria-label="Protection item">
                                <option :value="0">Empty</option>
                                <option v-for="h in guards" :key="h.i" :value="h.i">{{ h.row.n }}</option>
                            </select>
                        </label>
                        <span class="upg-cap">Cash</span>
                    </div>
                </div>

                <span class="upg-cap left">Rune stone</span>
                <div class="upg-runes">
                    <button v-for="r in runes" :key="r.i" type="button" class="upg-rune" :class="{ idle: !runeNow(r) }" :aria-pressed="runeSel.includes(r.i)" :disabled="broken"
                        :title="`${idx.items.get(r.i)?.n ?? r.i}: +${r.add}% with ${idx.items.get(r.gem)?.n ?? r.gem}`" @click="toggleRune(r)">
                        <Thumb type="items" :row="idx.items.get(r.i)" :size="32" />
                        <small>+{{ r.add }}</small>
                    </button>
                </div>

                <div class="upg-bar">
                    <span class="upg-lab">reinforce</span>
                    <div class="upg-track"><div class="upg-fill" :class="{ run: busy }"></div></div>
                    <div class="upg-chance">
                        <span>{{ broken ? 'Item destroyed' : done ? 'Maximum refine' : `+${lv} → +${lv + 1}: ${cur.p}%` }}</span>
                        <span v-if="cur?.rune">{{ fmt(RUNE_FEE) }} Cegel</span>
                    </div>
                </div>
                <div class="upg-btns">
                    <button type="button" class="upg-ok" :disabled="done || busy" @click="tryOnce">OK</button>
                    <button type="button" class="upg-cancel" @click="reset">Cancel</button>
                </div>
                <p class="upg-result" :class="last?.res" role="status">{{ last?.text }}</p>
                <p class="upg-info">
                    <template v-if="broken">Press Cancel to start again.</template>
                    <template v-else-if="!done">If it fails: {{ failText(lv) }}.<template v-if="guardItem && !guardOn"> The protection item is accepted from +{{ guardFrom(s.graded) }}.</template></template>
                </p>
            </section>
        </div>

        <div class="rs-right">
            <section class="rs-box">
                <div class="rs-head"><h3>Result</h3><button type="button" :disabled="broken || lv >= s.to || busy" @click="toTarget">⏩ Refine to +{{ s.to }}</button></div>
                <div class="totals">
                    <div><span class="note">Tries</span><b>{{ fmt(tally.tries) }}</b></div>
                    <div><span class="note">Success / fail</span><b>{{ tally.ok }} / {{ tally.fail }}</b></div>
                    <div><span class="note">Rune stones</span><b>{{ fmt(tally.runes) }}</b></div>
                    <div><span class="note">Rune fee</span><b>{{ fmt(tally.runes * RUNE_FEE) }}</b></div>
                    <div><span class="note">Protection items</span><b>{{ fmt(tally.guards) }}</b></div>
                </div>
                <div v-if="tally.tries" class="refs"><Ref v-for="[g, k] in gemsOf(tally.gems)" :key="g" type="items" :id="g" :q="k" /></div>
                <ol v-if="log.length" class="rs-log">
                    <li v-for="l in log" :key="l.n" :class="l.res"><small>#{{ l.n }} · +{{ l.from }} · {{ l.p }}%</small> {{ l.text }}</li>
                </ol>
                <p v-if="tally.tries > LOG_MAX" class="note">History shows the last {{ LOG_MAX }} tries.</p>
                <p v-if="!log.length" class="note">Press OK to try once, or refine straight to the target.</p>
            </section>

            <section class="rs-box">
                <div class="rs-head"><h3>Average of {{ fmt(stats?.n ?? N) }} runs <small class="note">+{{ s.from }} → +{{ s.to }}</small></h3><button type="button" @click="simulate">📊 Simulate</button></div>
                <template v-if="stats">
                    <div class="totals">
                        <div><span class="note">Reach +{{ s.to }}</span><b>{{ pct(stats.ok) }}</b></div>
                        <div><span class="note">Item destroyed</span><b>{{ pct(stats.broke) }}</b></div>
                        <div v-if="stats.stuck"><span class="note">Still short after 5,000 tries</span><b>{{ pct(stats.stuck) }}</b></div>
                        <div><span class="note">Tries per run</span><b>{{ one(stats.tries) }}</b></div>
                        <div v-if="stats.triesOk"><span class="note">Tries when it works</span><b>{{ one(stats.triesOk) }}</b></div>
                        <div v-if="stats.runes"><span class="note">Rune stones / fee</span><b>{{ one(stats.runes) }}</b><small class="note">{{ fmt(Math.round(stats.runes * RUNE_FEE)) }} Cegel</small></div>
                        <div v-if="stats.guards"><span class="note">Protection items</span><b>{{ one(stats.guards) }}</b></div>
                    </div>
                    <div class="refs"><Ref v-for="[g, k] in stats.gems" :key="g" type="items" :id="g" :note="`avg ${one(k)}`" /></div>
                </template>
                <p v-else class="note">Uses the rune stones, grade and protection item set in the window.</p>
            </section>
            <p class="note">Rates are the client's table (codex, another server); Miriel's server makes the real roll and may differ. Protection items work as their own text says, from +7 on G items and +8 on normal items. The refine fee isn't recorded, so only the rune stone fee (10,000 Cegel) is counted.</p>
        </div>
    </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { load } from '../data.js';
import Ref from '../components/Ref.vue';
import RefineSim from '../components/RefineSim.vue';

// Refine rates per kind, rune stones (+% for a gem), protection items, refinement manuals and the game's rules.
const data = ref(null);
const failed = ref(false);
const kind = ref('1');
const fetchData = () => {
    failed.value = false;
    load('refine').then(d => (data.value = d)).catch(() => (failed.value = true));
};
fetchData();
const levels = computed(() => data.value?.levels[kind.value] ?? []);
const runesFor = gem => (data.value?.runes ?? []).filter(r => r.gem === gem).sort((a, b) => a.add - b.add);
// what a failure does, as the client shows it: stays, destroyed (grade-dependent at +8) or drops to +(target - fp)
const onFail = l => (l.fail === 0 ? `Stays at +${l.lv - 1}` : l.fail === 2 ? 'Item destroyed'
    : l.fail === 3 ? `Normal: drops to +${Math.max(0, l.lv - l.fp)} · G/DG/XG: destroyed` : `Drops to +${Math.max(0, l.lv - l.fp)}`);
const MANUAL = { G: 'G items', Ac: 'Accuracy [Ac] items', A: 'Attack speed [A] items', C: 'Critical [C] items' };
</script>

<template>
    <header class="page-head"><h1>Refining</h1></header>
    <p v-if="failed" class="empty" role="alert">Refine data didn't load. <button type="button" @click="fetchData">Try again</button></p>
    <p v-else-if="!data" class="empty" role="status">Loading…</p>
    <template v-else>
        <div class="tabs" role="tablist">
            <button v-for="(label, k) in data.kinds" :key="k" type="button" role="tab" :aria-selected="kind === k" :class="{ on: kind === k }" @click="kind = k">{{ label }}</button>
        </div>
        <details class="card acc-d" open>
            <summary><span class="line-head">Simulator <small>{{ data.kinds[kind] }} · the refine window, try by try</small></span></summary>
            <RefineSim :key="kind" :levels="levels" :runes="data.runes" :helpers="data.helpers" :special="data.special" :kind="kind" />
        </details>
        <details class="card acc-d" open>
        <summary><span class="line-head">Success rates <small>per refine level, with rune stones</small></span></summary>
        <div class="table-wrap">
            <table class="list">
                <thead><tr><th scope="col">To +</th><th scope="col">Gem</th><th scope="col" class="num">Success</th><th scope="col">With a rune stone</th><th scope="col">On failure</th><th scope="col">Note</th></tr></thead>
                <tbody>
                    <tr v-for="l in levels" :key="l.lv">
                        <td>+{{ l.lv }}</td>
                        <td><Ref type="items" :id="l.gem" /></td>
                        <td class="num"><span class="rate" :style="{ '--p': l.p + '%' }">{{ l.p }}%</span></td>
                        <td>
                            <template v-if="l.lv >= 4 && l.p < 100 && runesFor(l.gem).length">
                                <span v-for="r in runesFor(l.gem)" :key="r.i" class="rune-rate"><span class="rate" :style="{ '--p': Math.min(100, l.p + r.add) + '%' }">{{ Math.min(100, l.p + r.add) }}%</span> <small>+{{ r.add }}</small></span>
                            </template>
                            <span v-else class="note">—</span>
                        </td>
                        <td>{{ onFail(l) }}</td>
                        <td class="note">{{ l.text }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p class="note">Rates are from the client files (codex); Miriel's server may differ. “With a rune stone” adds the rune's bonus to the base rate; the game only takes rune stones from +3 upward.</p>
        </details>

            <details v-if="data.runes?.length" class="card acc-d">
                <summary><span class="line-head">Rune stones <small>{{ data.runes.length }} · extra % for a gem</small></span></summary>
                <ul class="plain">
                    <li v-for="r in data.runes" :key="r.i" class="evo-row">
                        <Ref type="items" :id="r.i" />
                        <span class="badge">+{{ r.add }}%</span>
                        <span class="note">with</span>
                        <Ref type="items" :id="r.gem" />
                    </li>
                </ul>
                <p v-if="data.rules?.runeFrom" class="note">{{ data.rules.runeFrom }} {{ data.rules.runeFee }}</p>
            </details>
            <details v-if="data.helpers?.length" class="card acc-d">
                <summary><span class="line-head">Protection items <small>{{ data.helpers.length }} · what a failed refine keeps</small></span></summary>
                <ul class="plain">
                    <li v-for="h in data.helpers" :key="h.i" class="helper">
                        <Ref type="items" :id="h.i" />
                        <p class="note">{{ h.text }}</p>
                    </li>
                </ul>
            </details>

        <details v-if="data.manuals" class="card acc-d">
            <summary><span class="line-head">Refinement manuals <small>G, Ac, A and C items</small></span></summary>
            <div class="manual-grid">
                <div v-for="(list, k) in data.manuals" :key="k">
                    <h4>{{ MANUAL[k] ?? k }}</h4>
                    <table class="list">
                        <thead><tr><th scope="col">Manual recipe</th><th scope="col" class="num">Gear below Lv</th><th scope="col" class="num">%</th></tr></thead>
                        <tbody>
                            <tr v-for="m in list" :key="m.i"><td><Ref type="crafts" :id="m.i" /></td><td class="num">{{ m.lv }}</td><td class="num">{{ m.p }}%</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <p class="note">Each manual adds the grade to gear below that level; % as listed in the client's manual table. Click a manual for its recipe.</p>
        </details>

        <details v-if="data.rules" class="card acc-d">
            <summary><span class="line-head">Rules from the refine window</span></summary>
            <ul class="rules">
                <li v-for="(text, k) in data.rules" :key="k">{{ text }}</li>
            </ul>
        </details>
    </template>
</template>

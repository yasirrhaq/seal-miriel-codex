<script setup>
import { ref, reactive, computed } from 'vue';
import { fmt } from '../data.js';
import { runOnce, simulate as simulateRuns } from '../refineSim.js';
import Ref from './Ref.vue';

// Refine simulator on the client's rate table (codex); the rules live in refineSim.js (tested in tests/js).
const props = defineProps({ levels: Array, runes: Array, rules: Object });
const RUNE_FEE = 10000;
const N = 20000;
const s = reactive({ from: 0, to: 7, graded: false, rune: false });
const maxLv = computed(() => props.levels.length);
const opts = () => ({ from: +s.from, to: +s.to, graded: s.graded, rune: s.rune });
const stats = ref(null);
const single = ref(null);
const simulate = () => { if (+s.to > +s.from) stats.value = simulateRuns(props.levels, props.runes, opts(), N); };
const tryOnce = () => (single.value = runOnce(props.levels, props.runes, opts(), Math.random, true));
const fixRange = () => {
    s.from = Math.min(Math.max(0, +s.from || 0), maxLv.value - 1);
    s.to = Math.min(Math.max(+s.from + 1, +s.to || 0), maxLv.value);
    stats.value = single.value = null;
};
const pct = v => `${v.toFixed(v < 1 ? 2 : 1)}%`;
</script>

<template>
    <div class="sim">
        <form class="filters" @submit.prevent="simulate">
            <label><span>From</span><select v-model.number="s.from" @change="fixRange"><option v-for="n in maxLv" :key="n" :value="n - 1">+{{ n - 1 }}</option></select></label>
            <label><span>To</span><select v-model.number="s.to" @change="fixRange"><option v-for="n in maxLv" :key="n" :value="n" :disabled="n <= s.from">+{{ n }}</option></select></label>
            <label class="check"><input v-model="s.graded" type="checkbox" @change="stats = single = null"> Item has a grade (G / DG / XG)</label>
            <label class="check"><input v-model="s.rune" type="checkbox" @change="stats = single = null"> Use the best rune stone (from +3)</label>
            <button type="submit">Simulate {{ fmt(N) }} runs</button>
            <button type="button" class="ghost" @click="tryOnce">Try once</button>
        </form>

        <div v-if="stats" class="sim-result">
            <div class="totals card">
                <div><span class="note">Reach +{{ s.to }}</span><b>{{ pct(stats.ok) }}</b></div>
                <div><span class="note">Item destroyed</span><b>{{ pct(stats.broke) }}</b></div>
                <div><span class="note">Tries per run</span><b>{{ fmt(Math.round(stats.tries * 10) / 10) }}</b></div>
                <div v-if="stats.triesOk"><span class="note">Tries when it works</span><b>{{ fmt(Math.round(stats.triesOk * 10) / 10) }}</b></div>
                <div v-if="s.rune"><span class="note">Rune stones / fee</span><b>{{ fmt(Math.round(stats.runes * 10) / 10) }}</b> · {{ fmt(Math.round(stats.runes * RUNE_FEE)) }} Cegel</div>
            </div>
            <div class="evo-row">
                <span class="evo-label">Gems per run</span>
                <div class="refs"><Ref v-for="[g, k] in stats.gems" :key="g" type="items" :id="g" :note="`avg ${fmt(Math.round(k * 10) / 10)}`" /></div>
            </div>
        </div>

        <div v-if="single" class="sim-log card">
            <h3>One run: {{ single.ok ? `reached +${s.to}` : single.broke ? 'item destroyed' : 'stopped' }} after {{ single.tries }} tries</h3>
            <ol>
                <li v-for="(l, n) in single.log" :key="n" :class="l.ok ? 'ok' : 'bad'">
                    +{{ l.from }} → {{ l.ok ? `+${l.to}` : l.broke ? 'destroyed' : `fail, back to +${l.to}` }} <small>({{ l.p }}%)</small>
                </li>
            </ol>
        </div>
        <p class="note">Uses the client's rate table (codex, another server), applied the way the client describes it: a failure keeps the level, destroys the item, or drops it to the level the table gives. Miriel's server makes the real roll and may differ. Protection items aren't simulated.</p>
    </div>
</template>

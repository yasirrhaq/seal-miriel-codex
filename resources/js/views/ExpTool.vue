<script setup>
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { db, idx, fmt, matches, load, modalTo } from '../data.js';
import Thumb from '../components/Thumb.vue';
import Ref from '../components/Ref.vue';

// EXP from one level to another, how many kills of a monster that takes, and where to level.
const route = useRoute();
const table = ref(null);
const failed = ref(false);
const fetchData = () => {
    failed.value = false;
    load('exp').then(d => (table.value = d)).catch(() => (failed.value = true));
};
fetchData();

const from = ref(1);
const to = ref(50);
const monId = ref(null);
const q = ref('');
const hits = computed(() => (q.value.trim().length < 2 ? [] : db.monsters.filter(m => m.exp && matches(m, q.value.trim())).slice(0, 8)));

const maxLv = computed(() => table.value?.maxLv ?? 1);
const clamp = (v, lo = 1) => Math.min(Math.max(Math.trunc(+v || lo), lo), maxLv.value);
// the target can never be below the current level
watch(from, v => { if (+to.value < clamp(v)) to.value = clamp(v); });
const fixInputs = () => {
    from.value = clamp(from.value);
    to.value = clamp(to.value, from.value);
};
// exp[lv] = EXP needed to go from lv to lv + 1
const total = computed(() => {
    if (!table.value) return 0;
    const a = clamp(from.value), b = clamp(to.value, a);
    let sum = 0;
    for (let lv = a; lv < b; lv++) sum += table.value.exp[lv] ?? 0;
    return sum;
});
const nextLevel = computed(() => table.value?.exp[clamp(from.value)] ?? 0);
const mon = computed(() => idx.monsters.get(monId.value));
const kills = computed(() => (mon.value?.exp ? Math.ceil(total.value / mon.value.exp) : null));
function pick(m) {
    monId.value = m.i;
    q.value = '';
}

// where to level: real field monsters near your level, best EXP for the HP you have to chew through
const NOT_A_FIGHT = new Set(['trap', 'effect', 'circle', 'fire', 'box', 'gather']);
const picks = computed(() => {
    const lv = clamp(from.value);
    return db.monsters
        .filter(m => m.exp > 0 && m.hp > 0 && m.lv >= lv - 3 && m.lv <= lv + 5 && !NOT_A_FIGHT.has(m.k) && !/^\[Boss\]|^\[Stealth\]/i.test(m.n) && (m.mmaps?.length || m.maps?.length))
        .map(m => ({ m, rate: m.exp / m.hp }))
        .sort((a, b) => b.rate - a.rate || b.m.exp - a.m.exp)
        // one entry per name + level (variants repeat)
        .filter((x, n, all) => all.findIndex(y => y.m.n === x.m.n && y.m.lv === x.m.lv) === n)
        .slice(0, 8);
});
const where = m => (m.mmaps?.length ? m.mmaps : (m.maps ?? []).map(id => idx.maps.get(id)?.n).filter(Boolean)).slice(0, 2).join(' · ');
</script>

<template>
    <header class="page-head"><h1>EXP calculator</h1></header>
    <p v-if="failed" class="empty" role="alert">EXP table didn't load. <button type="button" @click="fetchData">Try again</button></p>
    <p v-else-if="!table" class="empty" role="status">Loading…</p>
    <template v-else>
        <div class="grid">
            <section class="card">
                <h3>Levels</h3>
                <div class="filters">
                    <label><span>Your level</span><input v-model="from" type="number" min="1" :max="maxLv" class="num" @change="fixInputs"></label>
                    <label><span>Target level</span><input v-model="to" type="number" :min="clamp(from)" :max="maxLv" class="num" @change="fixInputs"></label>
                </div>
                <p class="big">{{ fmt(total) }} <small>EXP</small></p>
                <p class="note">Next level alone: {{ fmt(nextLevel) }} EXP.</p>
            </section>
            <section class="card picker">
                <h3>Kills needed</h3>
                <input v-model="q" type="search" placeholder="Pick a monster" aria-label="Pick a monster">
                <ul v-if="hits.length" class="suggest" role="listbox">
                    <li v-for="m in hits" :key="m.i"><button type="button" @click="pick(m)"><Thumb type="monsters" :row="m" :size="24" /> {{ m.n }} <small>Lv {{ m.lv }} · {{ fmt(m.exp) }} EXP</small></button></li>
                </ul>
                <template v-if="mon">
                    <div class="refs"><Ref type="monsters" :id="mon.i" :note="fmt(mon.exp) + ' EXP each'" /></div>
                    <p class="big">{{ fmt(kills) }} <small>kills</small></p>
                </template>
            </section>
        </div>

        <section class="card recs">
            <h3>Where to level at Lv {{ clamp(from) }} <small>monsters Lv {{ Math.max(1, clamp(from) - 3) }}–{{ clamp(from) + 5 }}, most EXP per HP first</small></h3>
            <p v-if="!picks.length" class="note">No field monsters with recorded EXP near this level.</p>
            <div v-else class="table-wrap">
                <table class="list">
                    <thead><tr><th scope="col">Monster</th><th scope="col" class="num">Lv</th><th scope="col" class="num">EXP</th><th scope="col" class="num">HP</th><th scope="col" class="num">Kills to next lv</th><th scope="col">Where</th></tr></thead>
                    <tbody>
                        <tr v-for="{ m } in picks" :key="m.i">
                            <td><RouterLink :to="modalTo(route, 'monsters', m.i)" class="name"><Thumb type="monsters" :row="m" :size="28" /> {{ m.n }}</RouterLink></td>
                            <td class="num">{{ m.lv }}</td>
                            <td class="num">{{ fmt(m.exp) }}</td>
                            <td class="num">{{ fmt(m.hp) }}</td>
                            <td class="num">{{ fmt(Math.ceil(nextLevel / m.exp)) }}</td>
                            <td class="note">{{ where(m) }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
        <p class="note">EXP table and monster EXP come from the client files (codex); Miriel HP is used where Miriel has the Bale. Party, event and server bonuses aren't counted.</p>
    </template>
</template>

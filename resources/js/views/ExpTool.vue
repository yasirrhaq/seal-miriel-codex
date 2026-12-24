<script setup>
import { ref, computed } from 'vue';
import { db, idx, fmt, matches, load } from '../data.js';
import Thumb from '../components/Thumb.vue';
import Ref from '../components/Ref.vue';

// EXP from one level to another, and how many kills of a monster that takes.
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

const clamp = v => Math.min(Math.max(Math.trunc(+v || 1), 1), table.value?.maxLv ?? 1);
// exp[lv] = EXP needed to go from lv to lv + 1
const total = computed(() => {
    if (!table.value) return 0;
    const a = clamp(from.value), b = clamp(to.value);
    let sum = 0;
    for (let lv = Math.min(a, b); lv < Math.max(a, b); lv++) sum += table.value.exp[lv] ?? 0;
    return sum;
});
const mon = computed(() => idx.monsters.get(monId.value));
const kills = computed(() => (mon.value?.exp ? Math.ceil(total.value / mon.value.exp) : null));
function pick(m) {
    monId.value = m.i;
    q.value = '';
}
</script>

<template>
    <header class="page-head"><h1>EXP calculator</h1></header>
    <p v-if="failed" class="empty" role="alert">EXP table didn't load. <button type="button" @click="fetchData">Try again</button></p>
    <p v-else-if="!table" class="empty" role="status">Loading…</p>
    <div v-else class="grid">
        <section class="card">
            <h3>Levels</h3>
            <div class="filters">
                <label><span>From level</span><input v-model="from" type="number" min="1" :max="table.maxLv" class="num"></label>
                <label><span>To level</span><input v-model="to" type="number" min="1" :max="table.maxLv" class="num"></label>
            </div>
            <p class="big">{{ fmt(total) }} <small>EXP</small></p>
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
    <p class="note">EXP table and monster EXP come from the client files (codex). Party, event and server bonuses aren't counted.</p>
</template>

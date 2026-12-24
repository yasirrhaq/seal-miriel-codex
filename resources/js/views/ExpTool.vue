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

// where to level: real field monsters inside a level window you pick, ranked by the sort you pick.
// EXP per HP is the default: it favours monsters you kill fast for their EXP, not just big EXP numbers.
const NOT_A_FIGHT = new Set(['trap', 'effect', 'circle', 'fire', 'box', 'gather']);
const below = ref(5);
const above = ref(10);
const sortBy = ref('rate');
const mirielOnly = ref(false);
const bosses = ref('out'); // out | in | only
const isBoss = m => /^\[Boss\]/i.test(m.n);
const SORTS = { rate: ['EXP per HP', m => m.exp / m.hp], exp: ['EXP per kill', m => m.exp] };
const picks = computed(() => {
    const lv = clamp(from.value);
    const score = SORTS[sortBy.value][1];
    return db.monsters
        .filter(m => m.exp > 0 && m.hp > 0 && m.lv >= lv - below.value && m.lv <= lv + above.value && !NOT_A_FIGHT.has(m.k)
            && !/^\[Stealth\]/i.test(m.n) && (bosses.value === 'in' || isBoss(m) === (bosses.value === 'only'))
            && (m.mmaps?.length || m.maps?.length) && (!mirielOnly.value || m.src !== 'codex'))
        .sort((a, b) => score(b) - score(a) || b.exp - a.exp)
        // one entry per name + level (variants repeat)
        .filter((m, n, all) => all.findIndex(o => o.n === m.n && o.lv === m.lv) === n)
        .slice(0, 15);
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
            <h3>Where to level</h3>
            <div class="filters rec-filters">
                <label><span>Lower than me by up to</span>
                    <select v-model.number="below"><option v-for="v in [0, 5, 10, 30, 50]" :key="v" :value="v">{{ v }} levels</option></select></label>
                <label><span>Higher than me by up to</span>
                    <select v-model.number="above"><option v-for="v in [0, 5, 10, 30, 50]" :key="v" :value="v">{{ v }} levels</option></select></label>
                <label><span>Rank by</span>
                    <select v-model="sortBy"><option v-for="(o, k) in SORTS" :key="k" :value="k">{{ o[0] }}</option></select></label>
                <label><span>Bosses</span>
                    <select v-model="bosses"><option value="out">Leave out</option><option value="in">Include</option><option value="only">Only bosses</option></select></label>
                <label class="check"><input v-model="mirielOnly" type="checkbox"> Miriel Bale only</label>
            </div>
            <p class="note">Monsters Lv {{ Math.max(1, clamp(from) - below) }}–{{ clamp(from) + above }}. “EXP per HP” finds what levels you fastest for your damage; “EXP per kill” finds the biggest single rewards. Much higher monsters are harder to hit and kill, so widen the window step by step.</p>
            <p v-if="!picks.length" class="note">No field monsters with recorded EXP in this window.</p>
            <div v-else class="table-wrap">
                <table class="list">
                    <thead><tr><th scope="col">Monster</th><th scope="col" class="num">Lv</th><th scope="col" class="num">vs you</th><th scope="col" class="num">EXP</th><th scope="col" class="num">HP</th><th scope="col" class="num">EXP / 1k HP</th><th scope="col" class="num">Kills to next lv</th><th scope="col">Where</th></tr></thead>
                    <tbody>
                        <tr v-for="m in picks" :key="m.i">
                            <td><RouterLink :to="modalTo(route, 'monsters', m.i)" class="name"><Thumb type="monsters" :row="m" :size="28" /> {{ m.n }}</RouterLink></td>
                            <td class="num">{{ m.lv }}</td>
                            <td class="num" :class="m.lv > clamp(from) ? 'up' : m.lv < clamp(from) ? 'down' : ''">{{ m.lv === clamp(from) ? '=' : (m.lv > clamp(from) ? '+' : '') + (m.lv - clamp(from)) }}</td>
                            <td class="num">{{ fmt(m.exp) }}</td>
                            <td class="num">{{ fmt(m.hp) }}</td>
                            <td class="num">{{ fmt(Math.round((m.exp / m.hp) * 1000)) }}</td>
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

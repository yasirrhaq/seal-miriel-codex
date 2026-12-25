<script setup>
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { db, idx, fmt, load, modalTo } from '../data.js';
import Thumb from '../components/Thumb.vue';

// Where to level, every 5 levels. Without player damage, kills per minute can't be computed; the stand-in is
// EXP per HP over a map's spawns (fast kills for their EXP), weighted by how many of them spawn there.
const route = useRoute();
const table = ref(null);
load('exp').then(t => (table.value = t)).catch(() => {});

const BELOW = 3, ABOVE = 5, MIN_SPAWNS = 12;
const STEP = 5;
const withDungeons = ref(false);
const mirielOnly = ref(false);
// starter areas may not be reachable again after the tutorial, so they're opt-in
const withStarter = ref(false);
const STARTER = /tutorial|island of beginning/i;
const FIELD = /^(Field|Town|Indoors|Unison Square)$/;
const NOT_A_FIGHT = new Set(['trap', 'effect', 'circle', 'fire', 'box', 'gather']);
const fights = m => m && m.exp > 0 && m.hp > 0 && !NOT_A_FIGHT.has(m.k) && !/^\[Boss\]|^\[Stealth\]/i.test(m.n) && (!mirielOnly.value || m.src !== 'codex');

// best spots for a level: per map, monsters in the window, spawn-weighted EXP per HP
function spots(lv) {
    const out = [];
    for (const map of db.maps) {
        if (!withDungeons.value && map.k && !FIELD.test(map.k)) continue;
        if (!withStarter.value && STARTER.test(map.n)) continue;
        const mons = Object.entries(map.cnt ?? {})
            .map(([id, n]) => ({ m: idx.monsters.get(+id), n }))
            .filter(({ m }) => fights(m) && m.lv >= lv - BELOW && m.lv <= lv + ABOVE);
        const spawns = mons.reduce((a, x) => a + x.n, 0);
        if (spawns < MIN_SPAWNS) continue;
        const exp = mons.reduce((a, x) => a + x.n * x.m.exp, 0);
        const hp = mons.reduce((a, x) => a + x.n * x.m.hp, 0);
        const def = mons.reduce((a, x) => a + x.n * (x.m.def ?? 0), 0) / spawns;
        out.push({ map, spawns, rate: exp / hp, avgExp: exp / spawns, def, mons: mons.sort((a, b) => b.m.exp / b.m.hp - a.m.exp / a.m.hp) });
    }
    return out.sort((a, b) => b.rate - a.rate || a.def - b.def).slice(0, 3);
}
const steps = computed(() => {
    if (!table.value) return [];
    const max = table.value.maxLv;
    const levels = [1, ...Array.from({ length: Math.floor(max / STEP) }, (_, n) => (n + 1) * STEP)].filter(l => l < max);
    return levels.map((lv, n) => {
        const to = levels[n + 1] ?? max;
        let need = 0;
        for (let l = lv; l < to; l++) need += table.value.exp[l] ?? 0;
        const best = spots(lv);
        return { lv, to, need, best, kills: best[0] ? Math.ceil(need / best[0].avgExp) : null };
    });
});
const myLv = ref('');
const shown = computed(() => {
    const l = +myLv.value;
    return l ? steps.value.filter(s => s.to > l).slice(0, 6) : steps.value;
});
</script>

<template>
    <header class="page-head"><h1>Levelling guide</h1></header>
    <p class="lead">Where to hunt every {{ STEP }} levels for the most EXP. Each step picks the map whose monsters near your level give the most EXP for their HP, counting how many of them spawn there.</p>
    <form class="filters" @submit.prevent>
        <label><span>Your level (optional)</span><input v-model="myLv" type="number" min="1" :max="table?.maxLv" class="num" placeholder="all"></label>
        <label class="check"><input v-model="withDungeons" type="checkbox"> Include dungeons &amp; instances</label>
        <label class="check"><input v-model="withStarter" type="checkbox"> Include starter areas (Tutorial Zone, Island of beginning)</label>
        <label class="check"><input v-model="mirielOnly" type="checkbox"> Miriel Bale only</label>
    </form>
    <p v-if="!table" class="empty" role="status">Loading…</p>
    <ol v-else class="timeline level-guide">
        <li v-for="s in shown" :key="s.lv" class="step">
            <span class="step-no lvl">{{ s.lv }}</span>
            <div class="card step-card">
                <div class="step-head">
                    <b class="mon-name">Lv {{ s.lv }}–{{ s.to }}</b>
                    <span class="note">{{ fmt(s.need) }} EXP to reach Lv {{ s.to }}<template v-if="s.kills"> · about {{ fmt(s.kills) }} kills at the best spot</template></span>
                </div>
                <p v-if="!s.best.length" class="note">No map has enough monsters Lv {{ Math.max(1, s.lv - BELOW) }}–{{ s.lv + ABOVE }} recorded. Try including dungeons, or the previous step's spot.</p>
                <div v-for="(sp, n) in s.best" :key="sp.map.i" class="spot" :class="{ best: n === 0 }">
                    <div class="spot-head">
                        <Thumb type="maps" :row="sp.map" :size="36" />
                        <div>
                            <RouterLink :to="modalTo(route, 'maps', sp.map.i)" class="spot-name">{{ n === 0 ? 'Go to ' : 'Or ' }}{{ sp.map.n }}</RouterLink>
                            <small class="note">{{ sp.map.k ?? 'map' }} · {{ sp.spawns }} spawns in range · {{ fmt(Math.round(sp.rate * 1000)) }} EXP per 1k HP · avg DEF {{ fmt(Math.round(sp.def)) }}</small>
                        </div>
                    </div>
                    <div class="spot-mons">
                        <RouterLink v-for="x in sp.mons.slice(0, n === 0 ? 5 : 3)" :key="x.m.i" :to="modalTo(route, 'monsters', x.m.i)" class="ref">
                            <Thumb type="monsters" :row="x.m" :size="24" />
                            <span>{{ x.m.n }}</span>
                            <small>Lv {{ x.m.lv }} · {{ fmt(x.m.exp) }} EXP · {{ fmt(x.m.hp) }} HP · ×{{ x.n }}</small>
                        </RouterLink>
                    </div>
                </div>
            </div>
        </li>
    </ol>
    <p class="note">Monsters from {{ BELOW }} levels below to {{ ABOVE }} above the step, at least {{ MIN_SPAWNS }} spawns on the map. Your damage isn't in the data, so this ranks by EXP per HP (low HP, good EXP) and breaks ties by lower DEF; much higher monsters are also harder to hit. EXP and DEF are codex values; HP is Miriel's where Miriel has the Bale. Spawn counts come from the client spawn tables.</p>
</template>

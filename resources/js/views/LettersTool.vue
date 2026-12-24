<script setup>
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { idx, fmt, load, matches, modalTo } from '../data.js';
import Thumb from '../components/Thumb.vue';
import Ref from '../components/Ref.vue';

// Letter / item quests: an item (usually a monster drop) starts the quest; bring it to an NPC for the reward.
const route = useRoute();
const list = ref(null);
const failed = ref(false);
const fetchList = () => {
    failed.value = false;
    load('letters').then(d => (list.value = d)).catch(() => (failed.value = true));
};
fetchList();

const q = ref('');
const onlyDropped = ref(true);
const limit = ref(30);
const total = l => l.steps?.reduce((a, s) => ({ fame: a.fame + (s.fame ?? 0), cegel: a.cegel + (s.cegel ?? 0), exp: a.exp + (s.exp ?? 0) }), { fame: 0, cegel: 0, exp: 0 });
const droppers = l => {
    const seen = new Set();
    return (idx.dropBy[l.item] ?? []).filter(([m]) => {
        const mon = idx.monsters.get(m);
        const k = mon?.n + '|' + mon?.lv;
        return !seen.has(k) && seen.add(k);
    }).map(([m, g]) => [m, g]);
};
const rows = computed(() => (list.value ?? []).filter(l =>
    (!onlyDropped.value || idx.dropBy[l.item]) &&
    (!q.value.trim() || matches({ n: l.n + ' ' + (idx.items.get(l.item)?.n ?? ''), i: l.item }, q.value.trim()))));
const sorted = computed(() => [...rows.value].sort((a, b) => total(b).fame - total(a).fame || total(b).cegel - total(a).cegel));
</script>

<template>
    <header class="page-head">
        <h1>Letter quests</h1>
        <span v-if="list" class="count">{{ fmt(rows.length) }} of {{ fmt(list.length) }}</span>
    </header>
    <p class="lead">Quests that start from an item, like a letter a monster drops. Bring it to the NPC for fame, Cegel and EXP. Sorted by fame.</p>
    <p v-if="failed" class="empty" role="alert">Letter quests didn't load. <button type="button" @click="fetchList">Try again</button></p>
    <p v-else-if="!list" class="empty" role="status">Loading…</p>
    <template v-else>
        <form class="filters" role="search" @submit.prevent>
            <input v-model="q" type="search" placeholder="Search a letter or quest" aria-label="Search letter quests" @input="limit = 30">
            <label class="check"><input v-model="onlyDropped" type="checkbox" @change="limit = 30"> Only items monsters drop</label>
        </form>
        <p v-if="!sorted.length" class="empty">Nothing matches.</p>
        <div class="cards">
            <div v-for="l in sorted.slice(0, limit)" :key="l.item" class="card letter">
                <div class="mon-head">
                    <Thumb type="items" :row="idx.items.get(l.item)" :size="40" />
                    <div>
                        <RouterLink :to="modalTo(route, 'items', l.item)" class="mon-name">{{ l.n }}</RouterLink>
                        <small class="note">{{ idx.items.get(l.item)?.n ?? '#' + l.item }}</small>
                    </div>
                </div>
                <div class="reward-strip">
                    <span v-if="total(l).fame"><b>{{ fmt(total(l).fame) }}</b> fame</span>
                    <span v-if="total(l).cegel"><b>{{ fmt(total(l).cegel) }}</b> Cegel</span>
                    <span v-if="total(l).exp"><b>{{ fmt(total(l).exp) }}</b> EXP</span>
                    <span v-if="!total(l).fame && !total(l).cegel && !total(l).exp" class="note">No fame/Cegel/EXP recorded</span>
                </div>
                <ol v-if="l.steps?.length" class="letter-steps">
                    <li v-for="(s, n) in l.steps" :key="n">
                        <div class="evo-row">
                            <span class="evo-label">Hand in</span>
                            <div class="refs">
                                <Ref v-for="([id, k], j) in s.need ?? []" :key="j" type="items" :id="id" :q="k" />
                                <span v-if="!s.need?.length" class="note">nothing recorded</span>
                            </div>
                        </div>
                        <div v-if="s.npc" class="evo-row">
                            <span class="evo-label">To</span>
                            <div class="refs"><Ref type="npcs" :id="s.npc" /></div>
                        </div>
                        <div v-if="s.items?.length || s.fame || s.cegel || s.exp" class="evo-row">
                            <span class="evo-label">You get</span>
                            <div class="refs">
                                <Ref v-for="([id, k], j) in s.items ?? []" :key="j" type="items" :id="id" :q="k" />
                                <span v-if="s.fame" class="badge">{{ fmt(s.fame) }} fame</span>
                                <span v-if="s.cegel" class="badge">{{ fmt(s.cegel) }} Cegel</span>
                                <span v-if="s.exp" class="badge">{{ fmt(s.exp) }} EXP</span>
                            </div>
                        </div>
                    </li>
                </ol>
                <div v-if="droppers(l).length" class="evo-row">
                    <span class="evo-label">Dropped by</span>
                    <div class="refs"><Ref v-for="[m, g] in droppers(l).slice(0, 6)" :key="m" type="monsters" :id="m" :note="g" /><small v-if="droppers(l).length > 6" class="note">+{{ droppers(l).length - 6 }} more</small></div>
                </div>
            </div>
        </div>
        <button v-if="sorted.length > limit" type="button" class="more" @click="limit += 30">Show more ({{ fmt(sorted.length - limit) }} left)</button>
    </template>
</template>

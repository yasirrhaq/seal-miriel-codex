<script setup>
import { db, idx, options, fmt, byName, byNum } from '../data.js';
import DataList from '../components/DataList.vue';
import MonsterCard from '../components/MonsterCard.vue';

const rows = db.monsters;
// searching "geranium" also finds every monster that drops it
const names = new Map();
const dropNames = r => names.get(r.i) ?? names.set(r.i, (r.drops ?? []).flatMap(([, ids]) => ids.map(id => idx.items.get(id)?.n ?? '')).join(' ')).get(r.i);
const filters = [
    { key: 'map', label: 'Map', options: db.maps.filter(m => m.mons?.length).map(m => [m.i, m.n]).sort((a, b) => a[1].localeCompare(b[1])), test: (r, v) => r.maps?.includes(+v) },
    // bosses are the monsters the data names "[Boss] ..."
    { key: 'boss', label: 'Boss', options: [['boss', 'Bosses only'], ['normal', 'Non-bosses']], test: (r, v) => /^\[Boss\]/i.test(r.n) === (v === 'boss') },
    { key: 'el', label: 'Element', options: options(rows, r => r.el) },
    { key: 'k', label: 'Kind', options: options(rows, r => r.k) },
    // like Reunion's Bale list: the server's own Bale first; codex-only variants one click away
    { key: 'src', label: 'Source', options: [['miriel+codex', 'Miriel Bale'], ['codex', 'Codex only']], default: 'miriel+codex' },
];
const columns = [
    { label: 'Level', get: r => r.lv, num: true },
    { label: 'HP', get: r => fmt(r.hp), num: true },
    { label: 'EXP', get: r => fmt(r.exp), num: true },
    { label: 'Element', get: r => r.el ?? '' },
];
const sorts = [['Level ↑', byNum('lv')], ['Level ↓', byNum('lv', -1)], ['Name', byName], ['HP ↓', byNum('hp', -1)], ['EXP ↓', byNum('exp', -1)], ['ID', (a, b) => a.i - b.i]];
</script>

<template>
    <DataList title="Monsters" type="monsters" :rows="rows" :filters="filters" :columns="columns" :sorts="sorts" level
        :search="dropNames" placeholder="Search monsters, or an item they drop">
        <template #card="{ row }"><MonsterCard :mon="row" /></template>
    </DataList>
</template>

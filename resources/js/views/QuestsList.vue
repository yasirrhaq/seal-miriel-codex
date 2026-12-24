<script setup>
import { db, idx, options, byName, byNum } from '../data.js';
import DataList from '../components/DataList.vue';

const rows = db.quests;
const filters = [{ key: 't', label: 'Type', options: options(rows, r => r.t) }];
const columns = [
    { label: 'Type', get: r => r.t },
    { label: 'Level', get: r => r.lv ?? '', num: true },
    { label: 'Giver', get: r => (r.giver ?? []).map(n => idx.npcs.get(n)?.n).filter(Boolean).slice(0, 2).join(', ') },
];
const sorts = [['ID', (a, b) => a.i - b.i], ['Name', byName], ['Level', byNum('lv')]];
</script>

<template>
    <DataList title="Quests" type="quests" :rows="rows" :filters="filters" :columns="columns" :sorts="sorts" level />
</template>

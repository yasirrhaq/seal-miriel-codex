<script setup>
import { db, idx, options, byName } from '../data.js';
import DataList from '../components/DataList.vue';

const rows = db.npcs;
const mapOptions = [...new Set(rows.flatMap(r => idx.npcMaps[r.i] ?? []))]
    .map(id => idx.maps.get(id)).filter(Boolean).sort((a, b) => a.n.localeCompare(b.n)).map(m => [m.i, m.n]);
const filters = [
    { key: 'map', label: 'Map', options: mapOptions, test: (r, v) => (idx.npcMaps[r.i] ?? []).includes(+v) },
    { key: 'shop', label: 'Shop', options: [['1', 'Sells items']], test: r => !!r.shop?.length },
    { key: 'k', label: 'Kind', options: options(rows, r => r.k) },
];
const columns = [
    { label: 'Maps', get: r => (idx.npcMaps[r.i] ?? []).map(m => idx.maps.get(m)?.n).filter(Boolean).slice(0, 3).join(', ') },
    { label: 'Shop items', get: r => r.shop?.length || '', num: true },
];
const sorts = [['Name', byName], ['ID', (a, b) => a.i - b.i]];
</script>

<template>
    <DataList title="NPCs" type="npcs" :rows="rows" :filters="filters" :columns="columns" :sorts="sorts" />
</template>

<script setup>
import { db, idx, byName } from '../data.js';
import DataList from '../components/DataList.vue';

const rows = db.crafts;
const columns = [
    { label: 'Makes', get: r => (r.out ?? []).map(([id]) => idx.items.get(id)?.n).filter(Boolean).slice(0, 2).join(', ') + ((r.out?.length ?? 0) > 2 ? '…' : '') },
    { label: 'Materials', get: r => r.m?.length ?? 0, num: true },
];
const sorts = [['ID', (a, b) => a.i - b.i], ['Name', byName]];
</script>

<template>
    <DataList title="Crafting" type="crafts" :rows="rows" :columns="columns" :sorts="sorts" />
</template>

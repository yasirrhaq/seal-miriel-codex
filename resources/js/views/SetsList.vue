<script setup>
import { db, options, byName } from '../data.js';
import DataList from '../components/DataList.vue';

const rows = db.sets.sets;
const filters = [{ key: 'k', label: 'Kind', options: options(rows, r => r.k), test: (r, v) => r.k?.includes(v) }];
const columns = [
    { label: 'Kind', get: r => r.k?.join(', ') ?? '' },
    { label: 'Pieces', get: r => r.m.length, num: true },
    { label: 'Bonuses at', get: r => Object.keys(r.b ?? {}).join(', ') },
];
const sorts = [['ID', (a, b) => a.i - b.i], ['Name', byName]];
</script>

<template>
    <DataList title="Set bonuses" type="sets" :rows="rows" :filters="filters" :columns="columns" :sorts="sorts" />
</template>

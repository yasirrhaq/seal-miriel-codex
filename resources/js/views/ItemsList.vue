<script setup>
import { db, options, byName, byNum } from '../data.js';
import DataList from '../components/DataList.vue';

const rows = db.items;
const filters = [
    { key: 'c', label: 'Category', options: options(rows, r => r.c) },
    { key: 's', label: 'Type', options: options(rows, r => r.s) },
    { key: 'job', label: 'Class', options: options(rows, r => r.job), test: (r, v) => r.job?.includes(v) },
];
const columns = [
    { label: 'Type', get: r => r.s ?? r.c },
    { label: 'Level', get: r => r.lv ?? '', num: true },
    { label: 'Class', get: r => r.job?.join(', ') ?? '' },
];
const sorts = [['ID', (a, b) => a.i - b.i], ['Name', byName], ['Level ↑', byNum('lv')], ['Level ↓', byNum('lv', -1)]];
</script>

<template>
    <DataList title="Items" type="items" :rows="rows" :filters="filters" :columns="columns" :sorts="sorts" level />
</template>

<script setup>
import { db, options, byName, byNum } from '../data.js';
import DataList from '../components/DataList.vue';

const rows = db.skills;
const filters = [
    { key: 'j', label: 'Class', options: options(rows, r => r.j) },
    { key: 'type', label: 'Type', options: options(rows, r => r.type) },
];
const columns = [
    { label: 'Class', get: r => r.j ?? '' },
    { label: 'Type', get: r => r.type ?? '' },
    { label: 'Req. lv', get: r => r.req ?? '', num: true },
    { label: 'Max lv', get: r => r.max ?? '', num: true },
];
const sorts = [['ID', (a, b) => a.i - b.i], ['Name', byName], ['Req. level', byNum('req')]];
</script>

<template>
    <DataList title="Skills" type="skills" :rows="rows" :filters="filters" :columns="columns" :sorts="sorts" />
</template>

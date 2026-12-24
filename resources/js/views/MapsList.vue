<script setup>
import { db, options, byName } from '../data.js';
import DataList from '../components/DataList.vue';

const rows = db.maps;
const filters = [{ key: 'k', label: 'Kind', options: options(rows, r => r.k) }];
const columns = [
    { label: 'Kind', get: r => r.k ?? '' },
    { label: 'Monsters', get: r => r.mons?.length ?? 0, num: true },
    { label: 'NPCs', get: r => r.npcs?.length ?? 0, num: true },
];
const sorts = [['ID', (a, b) => a.i - b.i], ['Name', byName]];
</script>

<template>
    <DataList title="Maps" type="maps" :rows="rows" :filters="filters" :columns="columns" :sorts="sorts" />
</template>

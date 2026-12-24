<script setup>
import { ref, reactive, computed, watch, useSlots } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { matches, fmt, modalTo } from '../data.js';
import Thumb from './Thumb.vue';

// Searchable, filterable, sortable list shared by every list page.
//  filters: [{ key, label, options: [[value, label]], test(row, value), default }]
//  columns: [{ label, get(row), num }]        (table layout)
//  #card="{ row }" slot                        (card grid layout instead of the table)
//  sorts:   [[label, compare(a, b)]]  (first is the default)
//  level:   true adds a min/max level range on row.lv
//  search:  optional row -> extra searchable text
const props = defineProps({
    title: String,
    type: String,
    rows: { type: Array, required: true },
    columns: { type: Array, default: () => [] },
    filters: { type: Array, default: () => [] },
    sorts: { type: Array, default: () => [] },
    level: Boolean,
    search: { type: Function, default: null },
    placeholder: String,
});

const slots = useSlots();
const route = useRoute();
const router = useRouter();
const PAGE = slots.card ? 24 : 60;
const q = ref('');
const picked = reactive(Object.fromEntries(props.filters.map(f => [f.key, f.default ?? ''])));
const lmin = ref('');
const lmax = ref('');
const sort = ref(0);
const limit = ref(PAGE);

const result = computed(() => {
    const lo = +lmin.value || 0;
    const hi = lmax.value === '' ? Infinity : +lmax.value;
    const term = q.value.trim();
    const out = props.rows.filter(r =>
        (matches(r, term) || (props.search && term && matches({ n: props.search(r), i: '' }, term))) &&
        props.filters.every(f => picked[f.key] === '' || (f.test ? f.test(r, picked[f.key]) : String(r[f.key]) === picked[f.key])) &&
        (!props.level || ((r.lv ?? 0) >= lo && (r.lv ?? 0) <= hi)));
    const cmp = props.sorts[sort.value]?.[1];
    return cmp ? [...out].sort(cmp) : out;
});
watch([q, picked, lmin, lmax, sort], () => (limit.value = PAGE));

function reset() {
    q.value = lmin.value = lmax.value = '';
    for (const f of props.filters) picked[f.key] = f.default ?? '';
    sort.value = 0;
}
// whole row/card opens the modal; real links and buttons inside keep their own behaviour
function open(e, r) {
    if (e.target.closest('a, button, input, select')) return;
    router.push(modalTo(route, props.type, r.i));
}
</script>

<template>
    <header class="page-head">
        <h1>{{ title }}</h1>
        <span class="count">{{ fmt(result.length) }} of {{ fmt(rows.length) }}</span>
    </header>
    <form class="filters" role="search" @submit.prevent>
        <input v-model="q" type="search" :placeholder="placeholder ?? `Search ${title.toLowerCase()} by name or ID`" :aria-label="`Search ${title}`">
        <label v-for="f in filters" :key="f.key">
            <span>{{ f.label }}</span>
            <select v-model="picked[f.key]">
                <option value="">All</option>
                <option v-for="[v, l] in f.options" :key="v" :value="String(v)">{{ l }}</option>
            </select>
        </label>
        <template v-if="level">
            <label><span>Min lv</span><input v-model="lmin" type="number" min="0" inputmode="numeric" class="num"></label>
            <label><span>Max lv</span><input v-model="lmax" type="number" min="0" inputmode="numeric" class="num"></label>
        </template>
        <label v-if="sorts.length > 1">
            <span>Sort</span>
            <select v-model="sort">
                <option v-for="([l], n) in sorts" :key="l" :value="n">{{ l }}</option>
            </select>
        </label>
        <button type="button" class="ghost" @click="reset">Reset</button>
    </form>

    <p v-if="!result.length" class="empty">Nothing matches. Try fewer words or reset the filters.</p>
    <div v-else-if="slots.card" class="cards">
        <div v-for="r in result.slice(0, limit)" :key="r.i" class="card clickable" @click="open($event, r)">
            <slot name="card" :row="r" />
        </div>
    </div>
    <div v-else class="table-wrap">
        <table class="list">
            <thead>
                <tr>
                    <th scope="col">Name</th>
                    <th v-for="c in columns" :key="c.label" scope="col" :class="{ num: c.num }">{{ c.label }}</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="r in result.slice(0, limit)" :key="r.i" class="clickable" @click="open($event, r)">
                    <td>
                        <RouterLink :to="modalTo(route, type, r.i)" class="name">
                            <Thumb :type="type" :row="r" />
                            <span>{{ r.n || `#${r.i}` }}</span>
                            <small class="id">#{{ r.i }}</small>
                        </RouterLink>
                    </td>
                    <td v-for="c in columns" :key="c.label" :class="{ num: c.num }">{{ c.get(r) }}</td>
                </tr>
            </tbody>
        </table>
    </div>
    <button v-if="result.length > limit" type="button" class="more" @click="limit += PAGE">
        Show more ({{ fmt(result.length - limit) }} left)
    </button>
</template>

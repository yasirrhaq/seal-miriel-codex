<script setup>
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { db, idx, fmt, signed, matches, itemDetail, modalTo } from '../data.js';
import ItemIcon from '../components/ItemIcon.vue';

// Side-by-side item stats; the picked ids live in ?ids=1,2,3 so a comparison can be shared.
const MAX = 4;
const route = useRoute();
const router = useRouter();
const ids = computed(() => String(route.query.ids ?? '').split(',').map(Number).filter(id => idx.items.has(id)).slice(0, MAX));
const details = ref({});
watch(ids, async list => {
    for (const id of list) if (!details.value[id]) details.value = { ...details.value, [id]: await itemDetail(id).catch(() => ({})) };
}, { immediate: true });

const q = ref('');
const hits = computed(() => (q.value.trim().length < 2 ? [] : db.items.filter(r => matches(r, q.value.trim()) && !ids.value.includes(r.i)).slice(0, 8)));
const setIds = list => router.replace({ query: { ...route.query, ids: list.join(',') || undefined } });
function add(id) {
    setIds([...ids.value, id].slice(0, MAX));
    q.value = '';
}

const REQ = ['STR', 'AGI', 'INT', 'STA', 'WIS', 'LUK'];
const rows = computed(() => {
    const items = ids.value.map(id => ({ ...idx.items.get(id), ...details.value[id] }));
    const statKeys = [...new Set(items.flatMap(it => [...Object.keys(it.st ?? {}), ...Object.keys(it.opt ?? {}).filter(k => !(k in (it.st ?? {})))]))];
    return [
        ['Type', items.map(it => it.s ?? it.c)],
        ['Level', items.map(it => it.lv ?? '—')],
        ['Class', items.map(it => it.job?.join(', ') ?? '—')],
        ...statKeys.map(k => [k, items.map(it => { const v = it.st?.[k] ?? it.opt?.[k]; return v === undefined ? '—' : signed(v); })]),
        ...REQ.map((r, n) => [r + ' req.', items.map(it => (it.rq?.[n] ? fmt(it.rq[n]) : '—'))]).filter(([, vals]) => vals.some(v => v !== '—')),
        ['NPC sell', items.map(it => (it.sell ? fmt(it.sell) : '—'))],
    ];
});
</script>

<template>
    <header class="page-head"><h1>Compare items</h1></header>
    <form class="filters picker" role="search" @submit.prevent="hits[0] && add(hits[0].i)">
        <input v-model="q" type="search" :placeholder="ids.length >= MAX ? `Up to ${MAX} items` : 'Add an item by name or ID'" :disabled="ids.length >= MAX" aria-label="Add item to compare">
        <ul v-if="hits.length" class="suggest" role="listbox">
            <li v-for="h in hits" :key="h.i"><button type="button" @click="add(h.i)"><ItemIcon :im="h.im" :size="24" /> {{ h.n }} <small>#{{ h.i }}</small></button></li>
        </ul>
    </form>
    <p v-if="!ids.length" class="empty">Pick two or more items to see their stats side by side.</p>
    <div v-else class="table-wrap">
        <table class="list compare">
            <thead>
                <tr>
                    <th scope="col"></th>
                    <th v-for="id in ids" :key="id" scope="col">
                        <RouterLink :to="modalTo(route, 'items', id)" class="name"><ItemIcon :im="idx.items.get(id).im" /> {{ idx.items.get(id).n }}</RouterLink>
                        <button type="button" class="ghost tiny" :aria-label="`Remove ${idx.items.get(id).n}`" @click="setIds(ids.filter(x => x !== id))">✕</button>
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="[label, vals] in rows" :key="label">
                    <th scope="row">{{ label }}</th>
                    <td v-for="(v, n) in vals" :key="n">{{ v }}</td>
                </tr>
            </tbody>
        </table>
    </div>
</template>

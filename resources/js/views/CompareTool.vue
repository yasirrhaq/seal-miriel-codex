<script setup>
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { db, idx, fmt, signed, matches, itemDetail, modalTo } from '../data.js';
import ItemIcon from '../components/ItemIcon.vue';

// Side-by-side item stats; picked ids live in ?ids=1,2,3 so a comparison can be shared.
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
const remove = id => setIds(ids.value.filter(x => x !== id));
const onlyDiff = ref(false);

const items = computed(() => ids.value.map(id => ({ ...idx.items.get(id), ...details.value[id] })));
const REQ = ['STR', 'AGI', 'INT', 'STA', 'WIS', 'LUK'];
// numeric rows know which way is better; requirements and level are better when lower
const rows = computed(() => {
    const list = items.value;
    const statKeys = [...new Set(list.flatMap(it => [...Object.keys(it.st ?? {}), ...Object.keys(it.opt ?? {}).filter(k => !(k.replace(' %', '') in (it.st ?? {})))]))];
    const stat = k => list.map(it => it.st?.[k] ?? it.opt?.[k]);
    return [
        { group: 'Stats', rows: statKeys.map(k => ({ label: k.replace(' %', ''), vals: stat(k), better: 'high', pct: k.endsWith(' %'), signed: true })) },
        { group: 'Requirements', rows: [
            { label: 'Level', vals: list.map(it => it.lv), better: 'low' },
            ...REQ.map((r, n) => ({ label: r, vals: list.map(it => it.rq?.[n] || undefined), better: 'low' })),
            { label: 'Class', vals: list.map(it => it.job?.join(', ')), text: true },
        ] },
        { group: 'Price', rows: [{ label: 'NPC sell', vals: list.map(it => it.sell), better: 'high' }, { label: 'NPC buy', vals: list.map(it => it.buy) }] },
    ].map(g => ({ ...g, rows: g.rows.filter(r => r.vals.some(v => v !== undefined && v !== null && v !== '') && (!onlyDiff.value || new Set(r.vals.map(String)).size > 1)) }))
        .filter(g => g.rows.length);
});
const best = r => {
    if (r.text || !r.better || items.value.length < 2) return null;
    const nums = r.vals.filter(v => typeof v === 'number');
    if (nums.length < 2 || new Set(nums).size < 2) return null;
    return r.better === 'high' ? Math.max(...nums) : Math.min(...nums);
};
const show = (r, v) => (v === undefined || v === null || v === '' ? '—' : r.text ? v : (r.signed ? signed(v) : fmt(v)) + (r.pct ? '%' : ''));
const diff = (r, v, n) => {
    const base = r.vals[0];
    if (n === 0 || r.text || typeof v !== 'number' || typeof base !== 'number' || v === base) return '';
    return (v > base ? '+' : '') + fmt(v - base);
};
</script>

<template>
    <header class="page-head"><h1>Compare items</h1></header>
    <p class="lead">Pick up to {{ MAX }} items. The best value in each row is highlighted; small numbers show the difference from the first item.</p>

    <div class="cmp-cards">
        <div v-for="it in items" :key="it.i" class="card cmp-card">
            <button type="button" class="ghost tiny cmp-x" :aria-label="`Remove ${it.n}`" @click="remove(it.i)">✕</button>
            <ItemIcon :im="it.im" :size="48" />
            <RouterLink :to="modalTo(route, 'items', it.i)" class="mon-name">{{ it.n }}</RouterLink>
            <small class="note">{{ it.s ?? it.c }}<template v-if="it.lv"> · Lv {{ it.lv }}</template></small>
        </div>
        <form v-if="items.length < MAX" class="card cmp-card cmp-add picker" role="search" @submit.prevent="hits[0] && add(hits[0].i)">
            <span class="cmp-plus" aria-hidden="true">+</span>
            <input v-model="q" type="search" :placeholder="items.length ? 'Add another item' : 'Search an item to compare'" aria-label="Add item to compare">
            <ul v-if="hits.length" class="suggest" role="listbox">
                <li v-for="h in hits" :key="h.i"><button type="button" @click="add(h.i)"><ItemIcon :im="h.im" :size="24" /> {{ h.n }} <small>{{ h.s ?? h.c }}<template v-if="h.lv"> · Lv {{ h.lv }}</template></small></button></li>
            </ul>
        </form>
    </div>

    <template v-if="items.length">
        <label class="check cmp-toggle"><input v-model="onlyDiff" type="checkbox"> Only rows that differ</label>
        <div class="table-wrap">
            <table class="list compare">
                <thead>
                    <tr>
                        <th scope="col" class="sticky-col"></th>
                        <th v-for="it in items" :key="it.i" scope="col"><span class="name"><ItemIcon :im="it.im" :size="24" /> {{ it.n }}</span></th>
                    </tr>
                </thead>
                <tbody v-for="g in rows" :key="g.group">
                    <tr class="cmp-group"><th :colspan="items.length + 1" scope="rowgroup">{{ g.group }}</th></tr>
                    <tr v-for="r in g.rows" :key="r.label">
                        <th scope="row" class="sticky-col">{{ r.label }}</th>
                        <td v-for="(v, n) in r.vals" :key="n" :class="{ win: best(r) !== null && v === best(r) }">
                            {{ show(r, v) }} <small v-if="diff(r, v, n)" class="delta">{{ diff(r, v, n) }}</small>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </template>
    <p v-else class="empty">Search an item above to start. Every item popup also has a Compare button.</p>
</template>

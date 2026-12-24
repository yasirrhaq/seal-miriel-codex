<script setup>
import { ref, computed } from 'vue';
import { load } from '../data.js';
import Ref from '../components/Ref.vue';

// Success and failure table per refine kind (codex client data; the server decides the real roll).
const data = ref(null);
const failed = ref(false);
const kind = ref('1');
const fetchData = () => {
    failed.value = false;
    load('refine').then(d => (data.value = d)).catch(() => (failed.value = true));
};
fetchData();
const levels = computed(() => data.value?.levels[kind.value] ?? []);
</script>

<template>
    <header class="page-head"><h1>Refining</h1></header>
    <p v-if="failed" class="empty" role="alert">Refine data didn't load. <button type="button" @click="fetchData">Try again</button></p>
    <p v-else-if="!data" class="empty" role="status">Loading…</p>
    <template v-else>
        <div class="tabs" role="tablist">
            <button v-for="(label, k) in data.kinds" :key="k" type="button" role="tab" :aria-selected="kind === k" :class="{ on: kind === k }" @click="kind = k">{{ label }}</button>
        </div>
        <div class="table-wrap">
            <table class="list">
                <thead><tr><th scope="col">To +</th><th scope="col">Gem</th><th scope="col" class="num">Success</th><th scope="col">On failure</th><th scope="col">Note</th></tr></thead>
                <tbody>
                    <tr v-for="l in levels" :key="l.lv">
                        <td>+{{ l.lv }}</td>
                        <td><Ref type="items" :id="l.gem" /></td>
                        <td class="num"><span class="rate" :style="{ '--p': l.p + '%' }">{{ l.p }}%</span></td>
                        <td>{{ data.fail[l.fail] ?? '—' }}</td>
                        <td class="note">{{ l.text }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p class="note">Rates are from the client files (codex); Miriel's server may differ.</p>
    </template>
</template>

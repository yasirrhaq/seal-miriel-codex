<script setup>
import { ref } from 'vue';
import { fmt, load } from '../data.js';
import Ref from '../components/Ref.vue';

// Individuality (codex): stages with their slots, cost and success rate, and the stats it can roll.
const data = ref(null);
const failed = ref(false);
const fetchData = () => { failed.value = false; load('indiv').then(d => (data.value = d)).catch(() => (failed.value = true)); };
fetchData();
</script>

<template>
    <header class="page-head"><h1>Individuality</h1></header>
    <p class="warn-note">From the codex (another server); not confirmed for Miriel.</p>
    <p v-if="failed" class="empty" role="alert">Individuality data didn't load. <button type="button" @click="fetchData">Try again</button></p>
    <p v-else-if="!data" class="empty" role="status">Loading…</p>
    <template v-else>
        <section class="card section-gap">
            <h3>Stages</h3>
            <div class="table-wrap">
                <table class="list">
                    <thead><tr><th scope="col">Stage</th><th scope="col" class="num">Slots</th><th scope="col" class="num">Fame</th><th scope="col" class="num">Level</th><th scope="col" class="num">Success</th><th scope="col" class="num">Calibration</th></tr></thead>
                    <tbody>
                        <tr v-for="s in data.stages" :key="s.st">
                            <td>{{ s.st }}</td><td class="num">{{ s.slots }}</td><td class="num">{{ s.fame ? fmt(s.fame) : '—' }}</td><td class="num">{{ s.lv ?? '—' }}</td>
                            <td class="num"><span v-if="s.rate" class="rate" :style="{ '--p': s.rate + '%' }">{{ s.rate }}%</span><span v-else>—</span></td><td class="num">{{ s.cal }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <p v-if="data.ticket" class="evo-row"><span class="evo-label">Ticket</span><Ref type="items" :id="data.ticket" /></p>
            <p v-if="data.scale?.note" class="note">{{ data.scale.note }}</p>
        </section>
        <section class="card section-gap">
            <h3>Stats it can roll <small>grades {{ data.grades?.join(', ') }}</small></h3>
            <div class="refs"><span v-for="k in data.kinds" :key="k.k" class="badge soft">{{ k.n }}</span></div>
        </section>
    </template>
</template>

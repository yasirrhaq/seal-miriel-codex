<script setup>
import { ref, computed } from 'vue';
import { fmt, load } from '../data.js';
import Ref from '../components/Ref.vue';
import Refs from '../components/Refs.vue';

// Arcane stones (codex): stone kinds and their options, enhance steps per kind, reroll costs, and what gems break into.
const data = ref(null);
const failed = ref(false);
const fetchData = () => { failed.value = false; load('arcane').then(d => (data.value = d)).catch(() => (failed.value = true)); };
fetchData();
const kind = ref('1');
const opt = k => data.value?.options?.[k]?.n ?? k;
const steps = computed(() => data.value?.steps?.[kind.value] ?? []);
const reroll = computed(() => data.value?.reroll?.[kind.value] ?? []);
const k = computed(() => data.value?.kinds.find(x => String(x.t) === kind.value));
</script>

<template>
    <header class="page-head"><h1>Arcane stones</h1></header>
    <p class="warn-note">From the codex (another server); not confirmed for Miriel.</p>
    <p v-if="failed" class="empty" role="alert">Arcane data didn't load. <button type="button" @click="fetchData">Try again</button></p>
    <p v-else-if="!data" class="empty" role="status">Loading…</p>
    <template v-else>
        <div class="tabs" role="tablist">
            <button v-for="x in data.kinds" :key="x.t" type="button" role="tab" :aria-selected="kind === String(x.t)" :class="{ on: kind === String(x.t) }" @click="kind = String(x.t)">{{ x.n }}</button>
        </div>
        <div class="grid section-gap">
            <section class="card">
                <h3>{{ k?.n }}</h3>
                <p>Own option: <b>{{ opt(k?.own) }}</b> · special option: <b>{{ opt(k?.sp) }}</b></p>
                <p class="note">Special options roll at steps {{ data.special?.join(', ') }}.</p>
                <div class="refs"><span class="note">Materials</span><Ref v-for="(id, n) in data.items" :key="n" type="items" :id="id" :note="n" /></div>
            </section>
            <section class="card">
                <h3>Option rolls <small>value ranges and their chance</small></h3>
                <div v-for="(o, key) in data.options" :key="key" class="opt-row">
                    <b>{{ o.n }}</b>
                    <span class="note">{{ o.bands.map(([lo, hi, p]) => `${lo}–${hi}: ${p}%`).join(' · ') }}</span>
                </div>
            </section>
        </div>
        <section class="card section-gap">
            <h3>Enhance steps</h3>
            <div class="table-wrap">
                <table class="list">
                    <thead><tr><th scope="col">Step</th><th scope="col">Materials</th><th scope="col" class="num">Success</th><th scope="col" class="num">Cegel</th><th scope="col" class="num">Reroll</th></tr></thead>
                    <tbody>
                        <tr v-for="(s, n) in steps" :key="s.step">
                            <td>{{ s.step }}<span v-if="s.special" class="badge soft">special</span></td>
                            <td><div class="refs"><Ref v-for="([id, q], j) in s.mats" :key="j" type="items" :id="id" :q="q" /></div></td>
                            <td class="num"><span class="rate" :style="{ '--p': s.rate + '%' }">{{ s.rate }}%</span></td>
                            <td class="num">{{ fmt(s.cegel) }}</td>
                            <td class="num">{{ reroll[n] ? `${reroll[n].mats.map(([, q]) => q).join('+')} · ${fmt(reroll[n].cegel)}` : '—' }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
        <section v-if="data.decompose?.length" class="card section-gap">
            <h3>Decompose gems into stone materials</h3>
            <div v-for="d in data.decompose" :key="d.from" class="evo-row">
                <Ref type="items" :id="d.from" />
                <span class="arrow">→</span>
                <div class="refs"><Ref v-for="([id, lo, hi, p], j) in d.out" :key="j" type="items" :id="id" :note="`${lo === hi ? lo : lo + '–' + hi} · ${p}%`" /></div>
            </div>
        </section>
    </template>
</template>

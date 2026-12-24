<script setup>
import { computed } from 'vue';
import { db, idx, fmt } from '../data.js';
import Refs from '../components/Refs.vue';
import Thumb from '../components/Thumb.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const set = computed(() => idx.sets.get(props.id));
// b = { pieces: [value per column of sets.cols] }; the highest reached threshold applies, they don't stack
const tiers = computed(() => Object.entries(set.value.b ?? {}).map(([pieces, vals]) => [
    pieces,
    vals.map((v, n) => (v ? `${db.sets.cols[n].n} +${fmt(v)}${db.sets.cols[n].u ?? ''}` : null)).filter(Boolean),
]));
</script>

<template>
    <NotFound v-if="!set" what="set" />
    <article v-else class="detail">
        <header class="head">
            <Thumb type="sets" :row="set" :size="56" />
            <div>
                <h1>{{ set.n }}</h1>
                <p class="sub">Set #{{ set.i }}<template v-if="set.k"> · {{ set.k.join(', ') }}</template></p>
            </div>
        </header>
        <section class="card">
            <h3>Bonuses</h3>
            <p class="note">Only the highest reached tier applies; tiers don't add up.</p>
            <dl class="facts">
                <template v-for="[pieces, list] in tiers" :key="pieces">
                    <dt>{{ pieces }} pieces</dt>
                    <dd>{{ list.join(', ') || '—' }}</dd>
                </template>
            </dl>
        </section>
        <Refs title="Pieces" type="items" :list="set.m" />
    </article>
</template>

<script setup>
import { ref, computed } from 'vue';
import Ref from './Ref.vue';

// A titled group of links; long groups show the first 60 until expanded.
// list items are ids, or [id, quantity] pairs, or [id, quantity, note].
const props = defineProps({ title: String, type: String, list: { type: Array, default: () => [] }, tier: String });
const all = ref(false);
const rows = computed(() => props.list.map(x => (Array.isArray(x) ? x : [x])));
const shown = computed(() => (all.value ? rows.value : rows.value.slice(0, 60)));
</script>

<template>
    <section v-if="list.length" class="card" :data-tier="tier">
        <h3>{{ title }} <small>{{ list.length }}</small></h3>
        <div class="refs">
            <Ref v-for="([id, q, note], n) in shown" :key="n" :type="type" :id="id" :q="q" :note="note" />
        </div>
        <button v-if="rows.length > shown.length" type="button" class="more" @click="all = true">Show all {{ rows.length }}</button>
    </section>
</template>

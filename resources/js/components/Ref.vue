<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { idx, fmt, modalTo } from '../data.js';
import Thumb from './Thumb.vue';

// A chip that opens any record in the modal: <Ref type="items" :id="260" :q="3" />
const props = defineProps({ type: String, id: Number, q: Number, note: String });
const route = useRoute();
const row = computed(() => idx[props.type]?.get(props.id));
const label = computed(() => row.value?.n || `#${props.id}`);
</script>

<template>
    <RouterLink v-if="row" :to="modalTo(route, type, id)" class="ref">
        <Thumb :type="type" :row="row" :size="24" />
        <span>{{ label }}</span>
        <small v-if="q > 1">×{{ fmt(q) }}</small>
        <small v-if="note" class="chip">{{ note }}</small>
    </RouterLink>
    <span v-else class="ref missing">{{ label }}<small v-if="q > 1"> ×{{ fmt(q) }}</small></span>
</template>

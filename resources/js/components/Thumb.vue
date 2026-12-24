<script setup>
import { computed } from 'vue';
import { thumbOf } from '../data.js';
import ItemIcon from './ItemIcon.vue';

// Icon for any record type; an empty tile keeps rows aligned when a record has no picture.
const props = defineProps({ type: String, row: Object, size: { type: Number, default: 32 } });
const t = computed(() => thumbOf(props.type, props.row));
</script>

<template>
    <ItemIcon v-if="t?.im" :im="t.im" :size="size" />
    <img v-else-if="t?.src" :src="'/data/' + t.src" alt="" class="thumb" :class="type" :style="{ width: size + 'px', height: size + 'px' }" loading="lazy">
    <span v-else class="icon blank" :style="{ width: size + 'px', height: size + 'px' }" aria-hidden="true"></span>
</template>

<script setup>
import { computed } from 'vue';

// im = [sheet path under /data, cell index]; every sheet is 16 x 16 cells of 32 px.
const props = defineProps({ im: { type: Array, default: null }, size: { type: Number, default: 32 } });
const style = computed(() => {
    if (!props.im) return null;
    const [file, cell] = props.im;
    const k = props.size / 32;
    return {
        backgroundImage: `url(/data/${file})`,
        backgroundPosition: `${-(cell % 16) * props.size}px ${-Math.floor(cell / 16) * props.size}px`,
        backgroundSize: `${512 * k}px ${512 * k}px`,
        width: props.size + 'px', height: props.size + 'px',
    };
});
</script>

<template>
    <span class="icon" :class="{ blank: !im }" :style="style" aria-hidden="true"></span>
</template>

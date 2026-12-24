<script setup>
// Label/value grid; rows whose value is empty are dropped.
const props = defineProps({ rows: { type: Array, default: () => [] } });
const shown = () => props.rows.filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length));
</script>

<template>
    <dl class="facts">
        <template v-for="[k, v] in shown()" :key="k">
            <dt>{{ k }}</dt>
            <dd>{{ Array.isArray(v) ? v.join(', ') : v }}</dd>
        </template>
    </dl>
</template>

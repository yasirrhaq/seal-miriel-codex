<script setup>
defineProps({ what: { type: String, default: 'page' } });
</script>

<template>
    <div class="boot">
        <h1>No such {{ what }}</h1>
        <p>It may have been removed or the link is wrong.</p>
        <RouterLink to="/">Back to search</RouterLink>
    </div>
</template>

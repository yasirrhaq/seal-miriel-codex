<script setup>
import { computed } from 'vue';
import { idx } from '../data.js';
import Thumb from '../components/Thumb.vue';
import QuestChain from '../components/QuestChain.vue';

// Popup: every quest to finish before quest `id` (opened from "Needs quest first" on an exchange).
const props = defineProps({ id: Number });
const quest = computed(() => idx.quests.get(props.id));
</script>

<template>
    <article class="detail">
        <header class="head">
            <Thumb type="quests" :row="quest ?? {}" :size="48" />
            <div>
                <h1>Quests needed first</h1>
                <p class="sub">To unlock: {{ quest?.n ?? 'quest #' + id }}</p>
            </div>
        </header>
        <QuestChain :id="id" />
    </article>
</template>

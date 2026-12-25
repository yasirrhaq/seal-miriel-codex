<script setup>
import { ref, computed } from 'vue';
import { idx, fmt } from '../data.js';
import Ref from './Ref.vue';
import QuestChain from './QuestChain.vue';

// One NPC trade: what it gives at a glance, then the hand-in -> reward columns. Negative Cegel is a fee.
const props = defineProps({ e: Object });
const showChain = ref(false);
const gives = computed(() => [
    props.e.exp && ['exp', 'EXP'],
    props.e.fame && ['fame', 'Fame'],
    props.e.cegel > 0 && ['cegel', 'Cegel'],
    props.e.give?.length && ['items', 'Items'],
    props.e.random && ['random', 'Random'],
].filter(Boolean));
</script>

<template>
    <div class="trade">
        <div class="trade-top">
            <small v-if="e.t" class="trade-title">{{ e.t }}</small>
            <span class="gives">
                <span v-for="[k, l] in gives" :key="k" class="give-tag" :data-k="k">{{ l }}</span>
            </span>
        </div>
        <div class="trade-kind">
            <span v-if="e.kind === 'quest'" class="kind-tag quest" title="Doing this sets a quest flag, so it counts as quest progress and normally works once">Quest step · one-time</span>
            <span v-else class="kind-tag exchange" title="Sets no quest flag, so nothing stops you repeating it while you have the items">Exchange · repeatable</span>
            <Ref v-if="e.quest" type="quests" :id="e.quest" note="quest" />
            <span v-else-if="e.qname" class="badge soft">{{ e.qname }}</span>
            <template v-if="e.needs">
                <button v-if="typeof e.needs === 'number'" type="button" class="kind-tag needs as-btn" :aria-expanded="showChain" @click="showChain = !showChain">
                    Needs quest first {{ showChain ? '▾' : '▸' }}
                </button>
                <span v-else class="kind-tag needs">Needs quest first</span>
                <Ref v-if="typeof e.needs === 'number'" type="quests" :id="e.needs" />
                <span v-else class="badge soft">{{ e.needs }}</span>
            </template>
            <span class="src-tag" :title="e.codexRw ? 'Reward values filled from the codex quest' : 'From Miriel NPC dialogue'">{{ e.codexRw ? 'codex' : 'Miriel' }}</span>
        </div>
        <QuestChain v-if="showChain && typeof e.needs === 'number'" :id="e.needs" />
        <div class="trade-io">
            <div class="trade-col">
                <span class="col-label">You give</span>
                <Ref v-for="([id, k], j) in e.need" :key="j" type="items" :id="id" :q="k" :title="idx.items.get(id)?.n" />
                <span v-if="e.cegel < 0" class="trade-chip cost"><b>{{ fmt(-e.cegel) }}</b> Cegel fee</span>
            </div>
            <span class="arrow" aria-hidden="true">→</span>
            <div class="trade-col">
                <span class="col-label">You get</span>
                <Ref v-for="([id, k], j) in e.give ?? []" :key="j" type="items" :id="id" :q="k" :title="idx.items.get(id)?.n" />
                <span v-if="e.random" class="trade-chip">🎲 Random reward<small v-if="e.times > 1">{{ e.times }} outcomes</small></span>
                <span v-if="e.cegel > 0" class="trade-chip"><b>{{ fmt(e.cegel) }}</b> Cegel</span>
                <span v-if="e.exp" class="trade-chip"><b>{{ fmt(e.exp) }}</b> EXP</span>
                <span v-if="e.fame" class="trade-chip"><b>{{ fmt(e.fame) }}</b> fame</span>
            </div>
        </div>
    </div>
</template>

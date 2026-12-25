<script setup>
import { ref, watch } from 'vue';
import { idx, questDetail } from '../data.js';
import Ref from './Ref.vue';

// Every quest needed before `id`, earliest first: each quest's "requires quest" links plus the quest flags its
// first way to start needs (mapped back to quests by journal flag).
// Named requirements without a quest id ("Talk with End") are shown as text.
const props = defineProps({ id: Number });
const chain = ref(null);
const failed = ref(false);

async function build(id) {
    const order = [];
    const seen = new Set();
    async function visit(qid, depth) {
        if (seen.has(qid) || depth > 40) return;
        seen.add(qid);
        const q = await questDetail(qid);
        for (const p of q?.pre ?? []) {
            if (p?.q) await visit(p.q, depth + 1);
            else if (p?.n && !seen.has('n:' + p.n)) { seen.add('n:' + p.n); order.push({ n: p.n }); }
        }
        // the quest's own way(s) to start also list quest flags that must be set first
        for (const flag of q?.v?.[0]?.pre ?? []) {
            const prev = idx.questByFlag.get(flag);
            if (prev && prev !== qid) await visit(prev, depth + 1);
        }
        order.push({ q: qid });
    }
    await visit(id, 0);
    return order;
}
watch(() => props.id, async id => {
    chain.value = null;
    failed.value = false;
    try {
        chain.value = await build(id);
    } catch {
        failed.value = true;
    }
}, { immediate: true });
</script>

<template>
    <div class="quest-chain">
        <p v-if="failed" class="note" role="alert">Couldn't load the quest chain.</p>
        <p v-else-if="!chain" class="note" role="status">Loading quest chain…</p>
        <template v-else>
            <p class="note">{{ chain.length === 1 ? 'This quest has no earlier quest recorded.' : `Do these ${chain.length} quests in order:` }}</p>
            <ol class="chain-list">
                <li v-for="(c, n) in chain" :key="n">
                    <Ref v-if="c.q" type="quests" :id="c.q" :note="n === chain.length - 1 ? 'unlocks this trade' : undefined" />
                    <span v-else class="badge soft">{{ c.n }}</span>
                </li>
            </ol>
        </template>
    </div>
</template>

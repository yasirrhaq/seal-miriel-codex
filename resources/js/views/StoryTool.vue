<script setup>
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { idx, fmt, load, modalTo } from '../data.js';
import Ref from '../components/Ref.vue';

// Main quests in play order, one tab per storyline; each step says who gives it, where, what to do and what comes next.
const route = useRoute();
const story = ref(null);
const failed = ref(false);
const pick = ref(0);
const fetchStory = () => {
    failed.value = false;
    load('story').then(s => (story.value = s)).catch(() => (failed.value = true));
};
fetchStory();
const line = computed(() => (pick.value === 'loose' ? story.value?.loose : story.value?.lines[pick.value]) ?? []);
const pos = computed(() => new Map(line.value.map((q, n) => [q.i, n + 1])));
const level = q => (!q.lv ? null : q.lv[1] ? `Lv ${q.lv[0]}–${q.lv[1]}` : `Lv ${q.lv[0]}+`);
// totals for a set of steps (whole storyline or one episode)
const sum = qs => qs.reduce((a, q) => ({ exp: a.exp + (q.rw?.exp ?? 0), fame: a.fame + (q.rw?.fame ?? 0), cegel: a.cegel + (q.rw?.cegel ?? 0), items: a.items + (q.rw?.items?.length ?? 0) }), { exp: 0, fame: 0, cegel: 0, items: 0 });
const episodes = computed(() => {
    const eps = [...new Set(line.value.map(q => q.ep).filter(Boolean))];
    return eps.map(ep => ({ ep, quests: line.value.filter(q => q.ep === ep) }));
});
const EP_NOTE = { 1: 'Episode 1 ends with “Part 1 Ending”.', 2: 'Episode 2: everything that continues after “Part 1 Ending”.' };
const epStart = (q, n) => q.ep && (n === 0 || line.value[n - 1].ep !== q.ep);
const warpTo = rw => [rw?.warp].flat().filter(Boolean).map(w => (Array.isArray(w) ? w[0] : w));
const reward = rw => [rw?.exp && `${fmt(rw.exp)} EXP`, rw?.fame && `${fmt(rw.fame)} fame`, rw?.cegel && `${fmt(rw.cegel)} Cegel`, rw?.job && `class change: ${rw.job}`].filter(Boolean).join(' · ');
</script>

<template>
    <header class="page-head"><h1>Main story</h1></header>
    <p class="lead">Main quests in the order you take them. Each storyline is its own chain; follow the numbers from top to bottom.</p>
    <p v-if="failed" class="empty" role="alert">Story didn't load. <button type="button" @click="fetchStory">Try again</button></p>
    <p v-else-if="!story" class="empty" role="status">Loading…</p>
    <template v-else>
        <div class="tabs story-tabs" role="tablist">
            <button v-for="(l, n) in story.lines" :key="n" type="button" role="tab" :aria-selected="pick === n" :class="{ on: pick === n }" @click="pick = n">
                {{ l[0].n }} <small>{{ l.length }}</small>
            </button>
            <button v-if="story.loose.length" type="button" role="tab" :aria-selected="pick === 'loose'" :class="{ on: pick === 'loose' }" @click="pick = 'loose'">
                Unlinked <small>{{ story.loose.length }}</small>
            </button>
        </div>
        <div v-if="line.length && pick !== 'loose'" class="totals card">
            <div><span class="note">This storyline</span><b>{{ line.length }}</b> quests</div>
            <div><span class="note">Total EXP</span><b>{{ fmt(sum(line).exp) }}</b></div>
            <div><span class="note">Total fame</span><b>{{ fmt(sum(line).fame) }}</b></div>
            <div><span class="note">Total Cegel</span><b>{{ fmt(sum(line).cegel) }}</b></div>
            <div v-for="e in episodes" :key="e.ep"><span class="note">Episode {{ e.ep }}</span><b>{{ e.quests.length }}</b> quests · {{ fmt(sum(e.quests).fame) }} fame</div>
        </div>
        <p v-if="pick === 'loose'" class="note">These main quests have no recorded link to the others, so their place in the order is unknown.</p>
        <ol class="timeline">
            <template v-for="(q, n) in line" :key="q.i">
            <li v-if="epStart(q, n)" class="ep-head"><span class="pill">Episode {{ q.ep }}</span> <span class="note">{{ EP_NOTE[q.ep] }}</span></li>
            <li class="step">
                <span class="step-no">{{ pick === 'loose' ? '•' : n + 1 }}</span>
                <div class="card step-card">
                    <div class="step-head">
                        <RouterLink :to="modalTo(route, 'quests', q.i)" class="mon-name">{{ q.n }}</RouterLink>
                        <span v-if="level(q)" class="badge">{{ level(q) }}</span>
                        <span v-if="q.ep" class="badge miriel">EP{{ q.ep }}</span>
                        <span v-if="q.ch && q.ch !== q.n" class="badge soft">{{ q.ch }}</span>
                    </div>
                    <div v-if="q.giver?.length || q.maps?.length" class="evo-row">
                        <span class="evo-label">Take from</span>
                        <div class="refs">
                            <Ref v-for="g in q.giver ?? []" :key="'n' + g" type="npcs" :id="g" />
                            <Ref v-for="m in (q.maps ?? []).slice(0, 3)" :key="'m' + m" type="maps" :id="m" />
                        </div>
                    </div>
                    <p v-if="q.how" class="how">{{ q.how }}</p>
                    <div v-if="q.rw" class="evo-row">
                        <span class="evo-label">Reward</span>
                        <div class="refs">
                            <Ref v-for="([id, k], j) in q.rw.items ?? []" :key="j" type="items" :id="id" :q="k" />
                            <span v-if="reward(q.rw)" class="note">{{ reward(q.rw) }}</span>
                        </div>
                    </div>
                    <div v-if="warpTo(q.rw).length || q.rw?.skills?.length || q.rw?.job" class="evo-row">
                        <span class="evo-label">Unlocks</span>
                        <div class="refs">
                            <Ref v-for="m in warpTo(q.rw)" :key="'w' + m" type="maps" :id="m" note="warp" />
                            <Ref v-for="sk in q.rw?.skills ?? []" :key="'s' + sk" type="skills" :id="Array.isArray(sk) ? sk[0] : sk" note="skill" />
                            <span v-if="q.rw?.job" class="badge">class: {{ q.rw.job }}</span>
                        </div>
                    </div>
                    <div v-if="q.next?.length" class="evo-row">
                        <span class="evo-label">Next</span>
                        <div class="refs"><Ref v-for="id in q.next" :key="id" type="quests" :id="id" :note="pos.get(id) ? `step ${pos.get(id)}` : undefined" /></div>
                    </div>
                </div>
            </li>
            </template>
        </ol>
    </template>
</template>

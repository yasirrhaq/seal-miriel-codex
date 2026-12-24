<script setup>
import { ref, computed, watch } from 'vue';
import { idx, fmt, questDetail } from '../data.js';
import Facts from '../components/Facts.vue';
import Refs from '../components/Refs.vue';
import Ref from '../components/Ref.vue';
import Thumb from '../components/Thumb.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const row = computed(() => idx.quests.get(props.id));
const quest = ref(null);
const failed = ref(false);

async function fetchQuest() {
    quest.value = null;
    failed.value = false;
    try {
        quest.value = await questDetail(props.id);
    } catch {
        failed.value = true;
    }
}
watch(() => props.id, fetchQuest, { immediate: true });

const level = q => (!q.lv ? null : q.lv[1] ? `${q.lv[0]}–${q.lv[1]}` : `${q.lv[0]}+`);
const reward = rw => rw && [
    ['EXP', rw.exp && fmt(rw.exp)],
    ['EXP %', rw.expp && rw.expp + '%'],
    ['Fame', rw.fame && fmt(rw.fame)],
    ['Cegel', rw.cegel && fmt(rw.cegel)],
    ['Class change', rw.job],
];
const STEP = { get: 'Collect', talk: 'Talk to', accept: 'Accept from', kill: 'Defeat', text: 'Note', dungeon: 'Clear dungeon' };
</script>

<template>
    <NotFound v-if="!row" what="quest" />
    <article v-else class="detail">
        <header class="head">
            <Thumb type="quests" :row="row" :size="56" />
            <div>
                <h1>{{ row.n }}</h1>
                <p class="sub">Quest #{{ row.i }} · {{ row.t }}<template v-if="quest?.alt"> · {{ quest.alt }}</template></p>
            </div>
        </header>
        <p v-if="failed" class="empty" role="alert">Quest details didn't load. <button type="button" @click="fetchQuest">Try again</button></p>
        <p v-else-if="!quest" class="empty" role="status">Loading…</p>
        <template v-else>
            <p v-for="(para, n) in quest.d ?? []" :key="n" class="desc">{{ para }}</p>
            <p v-if="quest.how" class="how">{{ quest.how }}</p>

            <section v-if="quest.guide?.sections?.length" class="card">
                <h3>Walkthrough</h3>
                <div v-for="(sec, n) in quest.guide.sections" :key="n" class="guide-sec">
                    <h4 v-if="sec.h">{{ sec.h }}</h4>
                    <ol class="steps">
                        <li v-for="(st, k) in sec.steps" :key="k">
                            <span>{{ st.t }}</span>
                            <q v-if="st.say">{{ st.say }}</q>
                            <div v-if="st.npc?.length || st.map?.length || st.item?.length || st.quest?.length" class="refs guide-refs">
                                <Ref v-for="id in st.npc ?? []" :key="'n' + id" type="npcs" :id="id" />
                                <Ref v-for="id in st.map ?? []" :key="'m' + id" type="maps" :id="id" />
                                <Ref v-for="id in st.item ?? []" :key="'i' + id" type="items" :id="id" />
                                <Ref v-for="id in st.quest ?? []" :key="'q' + id" type="quests" :id="id" />
                            </div>
                            <p v-if="st.note" class="note">{{ st.note }}</p>
                        </li>
                    </ol>
                </div>
            </section>

            <div class="grid">
                <section class="card">
                    <h3>Info</h3>
                    <Facts :rows="[['Type', quest.t], ['Level', level(quest)], ['Classes', quest.jobs]]" />
                </section>
                <section v-if="quest.rw" class="card">
                    <h3>Reward</h3>
                    <Facts :rows="reward(quest.rw)" />
                    <div v-if="quest.rw.items?.length" class="refs">
                        <Ref v-for="([id, q], n) in quest.rw.items" :key="n" type="items" :id="id" :q="q" />
                    </div>
                    <div v-if="quest.rw.skills?.length" class="refs">
                        <Ref v-for="s in quest.rw.skills" :key="s" type="skills" :id="Array.isArray(s) ? s[0] : s" />
                    </div>
                    <p v-if="quest.rw.warp">Warps to <Ref type="maps" :id="Array.isArray(quest.rw.warp) ? quest.rw.warp[0] : quest.rw.warp" /></p>
                </section>
            </div>

            <section v-if="quest.steps?.length" class="card">
                <h3>Steps</h3>
                <ol class="steps">
                    <li v-for="(s, n) in quest.steps" :key="n">
                        <b>{{ STEP[s.k] ?? s.k }}</b>
                        <Ref v-if="s.item" type="items" :id="s.item" :q="s.q" />
                        <Ref v-if="s.m" type="monsters" :id="s.m" :q="s.q" />
                        <Ref v-for="npc in s.npcs ?? []" :key="npc" type="npcs" :id="npc" />
                        <Ref v-if="s.map" type="maps" :id="s.map" />
                        <span v-if="s.s">{{ s.s }}</span>
                        <q v-if="s.say">{{ s.say }}</q>
                        <div v-if="s.mons?.length" class="from">
                            Dropped by:
                            <Ref v-for="m in s.mons.slice(0, 12)" :key="m" type="monsters" :id="m" />
                            <small v-if="s.nmons > 12">and {{ s.nmons - 12 }} more</small>
                        </div>
                    </li>
                </ol>
            </section>

            <Refs title="Quest giver" type="npcs" :list="quest.giver ?? []" />
            <Refs title="Maps" type="maps" :list="quest.maps ?? []" />
            <Refs title="Requires quest" type="quests" :list="quest.pre ?? []" />
            <Refs title="Leads to" type="quests" :list="quest.next ?? []" />

            <section v-if="quest.v?.length" class="card">
                <h3>Dialogue <small>{{ quest.v.length }} {{ quest.v.length === 1 ? 'way' : 'ways' }}</small></h3>
                <details v-for="(v, n) in quest.v" :key="n" class="talk">
                    <summary>Way {{ n + 1 }}: <template v-for="npc in v.npcs" :key="npc">{{ idx.npcs.get(npc)?.n ?? '#' + npc }} </template></summary>
                    <div v-for="(t, k) in v.talk" :key="k" class="line">
                        <p v-if="t.p" class="you">{{ t.p }}</p>
                        <p v-for="(line, j) in t.n" :key="j">{{ line }}</p>
                    </div>
                </details>
            </section>
        </template>
    </article>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { db, idx, fmt, signed, itemDetail, load } from '../data.js';
import ItemIcon from '../components/ItemIcon.vue';
import Facts from '../components/Facts.vue';
import Refs from '../components/Refs.vue';
import Ref from '../components/Ref.vue';
import NotFound from './NotFound.vue';

const props = defineProps({ id: Number });
const item = computed(() => idx.items.get(props.id));
const detail = ref(null);
const failed = ref(false);

async function fetchDetail() {
    detail.value = null;
    failed.value = false;
    try {
        detail.value = await itemDetail(props.id);
    } catch {
        failed.value = true;
    }
}
watch(() => props.id, fetchDetail, { immediate: true });

const REQ = ['STR', 'AGI', 'INT', 'STA', 'WIS', 'LUK'];
const facts = computed(() => {
    const d = detail.value ?? {};
    return [
        ['Category', [item.value.c, item.value.s].filter((v, n, a) => v && a.indexOf(v) === n).join(' / ')],
        ['Level', item.value.lv],
        ['Class', item.value.job],
        ['Fame', d.fame ? fmt(d.fame) : null],
        ['Requires', d.rq?.map((v, n) => (v ? `${REQ[n]} ${fmt(v)}` : null)).filter(Boolean)],
        ['NPC buy', d.buy ? fmt(d.buy) + ' Cegel' : null],
        ['NPC sell', d.sell ? fmt(d.sell) + ' Cegel' : null],
    ];
});
// Miriel stats first; codex option values only where Miriel has no such stat
const stats = computed(() => {
    const st = detail.value?.st ?? {};
    const opt = Object.entries(detail.value?.opt ?? {}).filter(([k]) => !(k.replace(' %', '') in st));
    return [...Object.entries(st).map(([k, v]) => [k, signed(v)]), ...opt.map(([k, v]) => [k.replace(' %', ''), signed(v) + (k.endsWith(' %') ? '%' : '')])];
});
const use = computed(() => {
    const u = db.consumables[props.id];
    return u && [['HP', u.hp && '+' + fmt(u.hp)], ['AP', u.ap && '+' + fmt(u.ap)], ['Cooldown', u.cd && u.cd + ' s']];
});
const pet = computed(() => idx.pets.get(props.id));
// letter / item quest started by this item: what to hand in, to whom, and the reward
const letters = ref(null);
load('letters').then(l => (letters.value = new Map(l.map(x => [x.item, x])))).catch(() => {});
const letter = computed(() => letters.value?.get(props.id) ?? null);
// monster variants share name and level; list each once, like the codex does
const drops = computed(() => {
    const seen = new Set();
    return (idx.dropBy[props.id] ?? [])
        .filter(([m, g]) => {
            const mon = idx.monsters.get(m);
            const key = `${mon?.n}|${mon?.lv}|${g}`;
            return !seen.has(key) && seen.add(key);
        })
        .map(([m, g]) => [m, 0, g])
        .sort((a, b) => (idx.monsters.get(a[0])?.lv ?? 0) - (idx.monsters.get(b[0])?.lv ?? 0));
});
// only gear shows stats: quest items, materials etc. reuse those columns for other values
const GEAR = new Set(['Weapon', 'Armor', 'Accessory', 'Costume', 'Pet', 'Guarder']);
// where to farm: every monster dropping it, easiest tier first, with the map where most of them spawn
const TIER_ORDER = { Common: 0, Uncommon: 1, Rare: 2, 'Very rare': 3 };
const farm = computed(() => drops.value.map(([m, , group]) => {
    const mon = idx.monsters.get(m);
    const where = db.maps.filter(map => map.cnt?.[m]).map(map => [map.i, map.cnt[m]]).sort((a, b) => b[1] - a[1]);
    return { mon, group, map: where[0], spawns: where.reduce((a, [, n]) => a + n, 0) };
}).filter(x => x.mon && x.map)
    .sort((a, b) => (TIER_ORDER[a.group] ?? 4) - (TIER_ORDER[b.group] ?? 4) || b.spawns - a.spawns || (a.mon.lv ?? 0) - (b.mon.lv ?? 0))
    .slice(0, 6));
const SOURCE = { miriel: 'Miriel', codex: 'Codex', 'miriel+codex': 'Miriel, extra fields from Codex' };
</script>

<template>
    <NotFound v-if="!item" what="item" />
    <article v-else class="detail">
        <header class="head">
            <ItemIcon :im="item.im" :size="64" />
            <div>
                <h1>{{ item.n }}</h1>
                <p class="sub">Item #{{ item.i }} · {{ item.s ?? item.c }}</p>
            </div>
        </header>

        <p v-if="failed" class="empty" role="alert">Details didn't load. <button type="button" @click="fetchDetail">Try again</button></p>
        <p v-else-if="detail?.d" class="desc">{{ detail.d }}</p>

        <div class="grid">
            <section class="card">
                <h3>Info</h3>
                <Facts :rows="facts" />
                <p v-if="detail?.src" class="note">Data: {{ SOURCE[detail.src] ?? detail.src }}</p>
                <div class="actions">
                    <RouterLink :to="{ path: '/compare', query: { ids: item.i } }" class="btn">Compare</RouterLink>
                    <RouterLink v-if="detail?.rk" to="/refining" class="btn">Refine rates</RouterLink>
                </div>
            </section>
            <section v-if="stats.length && GEAR.has(item.c)" class="card">
                <h3>Stats</h3>
                <Facts :rows="stats" />
            </section>
            <section v-if="use" class="card">
                <h3>Use effect</h3>
                <Facts :rows="use" />
            </section>
            <section v-if="pet" class="card">
                <h3>Pet</h3>
                <Facts :rows="[['Family', pet.fam], ['Kind', pet.kind], ['Level', pet.lv]]" />
                <div class="refs"><Ref type="pets" :id="pet.i" note="pet details" /></div>
            </section>
        </div>

        <section v-if="letter" class="card">
            <h3>Letter quest · {{ letter.n }}</h3>
            <p v-for="(d, n) in letter.d ?? []" :key="n" class="desc">{{ d }}</p>
            <ol class="letter-steps">
                <li v-for="(s, n) in letter.steps" :key="n">
                    <div class="evo-row">
                        <span class="evo-label">Hand in</span>
                        <div class="refs">
                            <Ref v-for="([id, k], j) in s.need ?? []" :key="j" type="items" :id="id" :q="k" />
                            <span v-if="!s.need?.length" class="note">nothing recorded</span>
                        </div>
                    </div>
                    <div v-if="s.npc" class="evo-row"><span class="evo-label">To</span><div class="refs"><Ref type="npcs" :id="s.npc" /></div></div>
                    <div v-if="s.items?.length || s.fame || s.cegel || s.exp" class="evo-row">
                        <span class="evo-label">You get</span>
                        <div class="refs">
                            <Ref v-for="([id, k], j) in s.items ?? []" :key="j" type="items" :id="id" :q="k" />
                            <span v-if="s.fame" class="badge">{{ fmt(s.fame) }} fame</span>
                            <span v-if="s.cegel" class="badge">{{ fmt(s.cegel) }} Cegel</span>
                            <span v-if="s.exp" class="badge">{{ fmt(s.exp) }} EXP</span>
                        </div>
                    </div>
                </li>
            </ol>
            <p class="note">Source: {{ letter.src === 'miriel' ? 'Miriel quest journal' : 'codex' }}</p>
        </section>
        <Refs title="Contains" type="items" :list="db.chests[item.i] ?? []" />
        <section v-if="farm.length" class="card">
            <h3>Where to farm <small>easiest drop tier first, then most spawns</small></h3>
            <ol class="farm-list">
                <li v-for="f in farm" :key="f.mon.i">
                    <Ref type="monsters" :id="f.mon.i" :note="`Lv ${f.mon.lv}`" />
                    <span class="tier" :data-tier="f.group">{{ f.group }}</span>
                    <span class="note">at</span>
                    <Ref type="maps" :id="f.map[0]" :note="`${f.map[1]} spawns`" />
                </li>
            </ol>
        </section>
        <Refs title="Dropped by" type="monsters" :list="drops" />
        <Refs title="Sold by" type="npcs" :list="idx.soldBy[item.i] ?? []" />
        <Refs title="Found in" type="items" :list="idx.inBox[item.i] ?? []" />
        <Refs title="Made by recipe" type="crafts" :list="idx.craftMakes[item.i] ?? []" />
        <Refs title="Used in recipe" type="crafts" :list="idx.craftUses[item.i] ?? []" />
        <Refs title="Manual for" type="crafts" :list="idx.manualFor[item.i] ?? []" />
        <section v-if="idx.setsOf[item.i]" class="card">
            <h3>Part of set</h3>
            <div class="refs"><Ref v-for="s in idx.setsOf[item.i]" :key="s" type="sets" :id="s" /></div>
        </section>
    </article>
</template>

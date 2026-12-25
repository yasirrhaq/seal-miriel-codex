<script setup>
import { ref, computed, watch, nextTick, defineAsyncComponent, h } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { TYPES, isBookmarked, toggleBookmark } from '../data.js';

// Shows the record named by ?m=<type>-<id> in a native <dialog>; Back, Esc, ✕ and the backdrop close it.
const views = import.meta.glob('../views/*View.vue');
const comps = {};
// modal-only types: no list page of their own (a quest chain opens from an exchange)
const MODAL_ONLY = { chain: 'Chain' };
const viewName = type => TYPES[type] ?? MODAL_ONLY[type];
// a view that fails to load (e.g. its file changed after an update) shows a reload prompt instead of a blank popup
const LoadFailed = { props: ['error'], render: () => h('div', { class: 'boot', role: 'alert' }, [h('p', "This part didn't load. The site may have been updated since you opened it."), h('button', { type: 'button', onClick: () => location.reload() }, 'Reload')]) };
const comp = type => (comps[type] ??= defineAsyncComponent({ loader: views[`../views/${viewName(type)}View.vue`], errorComponent: LoadFailed, timeout: 15000 }));

const route = useRoute();
const router = useRouter();
const dlg = ref(null);
const target = computed(() => {
    const m = /^([a-z]+)-(\d+)$/.exec(String(route.query.m ?? ''));
    return m && viewName(m[1]) ? { type: m[1], id: +m[2] } : null;
});

watch(target, async t => {
    await nextTick();
    const d = dlg.value;
    if (!d) return;
    if (t) {
        if (!d.open) d.showModal();
        d.scrollTop = 0;
    } else if (d.open) d.close();
}, { immediate: true });

// vue-router keeps the previous URL in history.state.back; a Back button only makes sense if that was a modal too
const canBack = computed(() => {
    void route.fullPath; // re-check on every navigation (history.state itself isn't reactive)
    return /[?&]m=/.test(String(window.history.state?.back ?? ''));
});

function close() {
    const query = { ...route.query };
    delete query.m;
    router.push({ path: route.path, query });
}
const onBackdrop = e => e.target === dlg.value && close();
</script>

<template>
    <dialog ref="dlg" class="modal" aria-label="Details" @cancel.prevent="close" @click="onBackdrop">
        <div v-if="target" class="modal-body">
            <div class="modal-bar">
                <button v-if="canBack" type="button" class="modal-back" @click="router.back()">← Back</button>
                <button v-if="TYPES[target.type]" type="button" class="modal-star" :aria-pressed="isBookmarked(target.type, target.id)" :title="isBookmarked(target.type, target.id) ? 'Remove from My list' : 'Add to My list'" @click="toggleBookmark(target.type, target.id)">{{ isBookmarked(target.type, target.id) ? '★ Saved' : '☆ Save' }}</button>
                <button type="button" class="modal-x" aria-label="Close" @click="close">✕</button>
            </div>
            <component :is="comp(target.type)" :id="target.id" :key="target.type + target.id" />
        </div>
    </dialog>
</template>

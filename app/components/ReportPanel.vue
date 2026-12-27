<script setup lang="ts">
const toast = useToast()
const all = ref<Bill[]>([])
const busy = ref(false)
const mode = ref('المعلقة')
const name = ref('')
const month = ref(new Date().toLocaleDateString('en-CA').slice(0, 7))
const fail = (e: any) => toast.add({ title: 'خطأ', description: e.data?.message || e.message, color: 'error', duration: 0 })
async function load() {
  try { all.value = (await $fetch<any>('/api/admin')).bills } catch (e) { fail(e) }
}
onMounted(load)
watch(mode, () => { name.value = '' })
const field = computed(() => mode.value === 'بائع' ? 'seller' : 'company')
const names = computed(() => [...new Set(all.value.map(b => b[field.value]).filter(Boolean))])
// Pending shows every date, so late bills are never missed
const shown = computed(() => all.value.filter(b => mode.value === 'المعلقة'
  ? !b.approved
  : b.date.startsWith(month.value) && (!name.value || b[field.value] === name.value))
  .sort((a, b) => a.date.localeCompare(b.date)))
const total = computed(() => shown.value.reduce((s, b) => s + calc(b.sales), 0))
async function send() {
  const ids = shown.value.filter(b => calc(b.sales) > 0).map(b => b.id)
  if (!confirm(`إرسال ${ids.length} فاتورة؟`)) return
  busy.value = true
  try {
    const d = await $fetch('/api/send', { method: 'POST', body: { ids } })
    toast.add({ title: `تم إرسال ${d.sent}`, color: 'success' })
    await load()
  } catch (e) { fail(e) }
  busy.value = false
}
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <USelect v-model="mode" :items="['المعلقة', 'شركة', 'بائع', 'ALL الشهر']" class="w-40" />
    <UInput v-if="mode !== 'المعلقة'" v-model="month" type="month" />
    <USelectMenu v-if="mode === 'شركة' || mode === 'بائع'" v-model="name" :items="names" placeholder="اختر الاسم" class="w-52" />
    <UButton v-if="mode === 'المعلقة' && shown.length" :loading="busy" @click="send">اعتماد وإرسال الكل</UButton>
  </div>
  <b>الفواتير: {{ shown.length }} | الإجمالي: {{ total }}</b>
  <div class="overflow-auto max-h-[70vh]">
    <table class="w-full whitespace-nowrap">
      <thead class="sticky top-0 bg-elevated"><tr><th v-for="(_, h) in COLS" :key="h" class="p-2 text-start">{{ h }}</th></tr></thead>
      <tbody><tr v-for="b in shown" :key="b.id" class="border-b border-default"><td v-for="(get, h) in COLS" :key="h" class="p-2">{{ get(b) }}</td></tr></tbody>
    </table>
  </div>
</template>

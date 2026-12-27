<script setup lang="ts">
type Row = Bill & { dirty?: boolean, saving?: boolean }
const toast = useToast()
const date = ref(new Date().toLocaleDateString('en-CA'))
const type = ref(TYPES[0]!)
const rows = ref<Row[]>([])
const lists = ref({ companies: [] as string[], guides: [] as string[], sellers: [] as string[] })
const busy = ref(false)
const focus = ref('')

const list = computed(() => rows.value.filter(r => r.type === type.value))
const fields = computed(() => [
  ['company', 'Company'], ['guide', 'Guide'], ['seller', 'Seller'], ['sales', 'Sales'],
  ...(type.value === 'بردي' ? [['tips', 'tips']] : []), ['rate', 'Commission Rate'], ['notes', 'Notes']
] as [keyof Bill, string][])
const filled = (r: Row) => fields.value.some(([f]) => r[f])
const total = (f: 'sales' | 'tips') => list.value.reduce((s, r) => s + calc(r[f]), 0)
const ready = computed(() => list.value.filter(r => !r.approved && !r.dirty && !r.saving && calc(r.sales) > 0
  && lists.value.companies.some(c => norm(c) === norm(r.company))))

const fail = (e: any) => toast.add({ title: 'خطأ', description: e.data?.message || e.message, color: 'error', duration: 0 })
const unsaved = () => rows.value.some(r => r.dirty || r.saving)

function addBlank() {
  const last = list.value.at(-1)
  if (!last || filled(last)) rows.value.push({ id: crypto.randomUUID(), date: date.value, type: type.value,
    company: '', guide: '', seller: '', sales: '', tips: '', notes: '', approved: '', rate: '' })
}
async function load() {
  busy.value = true
  try {
    const d = await $fetch<any>('/api/bills', { query: { date: date.value } })
    lists.value = d
    rows.value = d.bills
    addBlank()
  } catch (e) { fail(e) }
  busy.value = false
}
function edit(r: Row, f: keyof Bill, v: string) {
  r[f] = v
  r.dirty = true
  r.approved = ''
  addBlank()
}
async function save(r: Row) {
  if (!r.dirty || r.saving) return
  r.dirty = false
  r.saving = true
  try {
    await $fetch('/api/bills', { method: 'POST', body: r })
    r.saving = false
    if (r.dirty) await save(r)
  } catch (e) {
    r.saving = false
    r.dirty = true
    fail(e)
  }
}
const leave = (e: FocusEvent, r: Row) => {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) save(r)
}
function enter(e: KeyboardEvent) {
  const tr = (e.target as HTMLElement).closest('tr')!
  nextTick(() => tr.nextElementSibling?.querySelector('input')?.focus())
}
async function remove(r: Row) {
  if (r.saving || !confirm('حذف الفاتورة؟')) return
  try {
    await $fetch('/api/bills', { method: 'DELETE', body: r })
    rows.value = rows.value.filter(x => x.id !== r.id)
    addBlank()
  } catch (e) { fail(e) }
}
async function send() {
  if (unsaved() || !confirm(`إرسال ${ready.value.length} فاتورة؟`)) return
  busy.value = true
  try {
    const d = await $fetch('/api/send', { method: 'POST', body: { ids: ready.value.map(r => r.id) } })
    toast.add({ title: `تم إرسال ${d.sent} فاتورة`, color: 'success' })
    await load()
  } catch (e) { fail(e) }
  busy.value = false
}
function setDate(v: string) {
  if (unsaved()) return fail(new Error('انتظر حفظ كل السطور أولاً'))
  date.value = v
  load()
}
watch(type, addBlank)
onMounted(load)
</script>

<template>
  <UApp>
    <UDashboardGroup>
      <UDashboardSidebar collapsible>
        <b>المبيعات</b>
        <UNavigationMenu orientation="vertical" :items="TYPES.map(t => ({ label: t, icon: 'i-lucide-receipt', active: t === type, onSelect: () => { type = t } }))" />
        <template #footer><UColorModeButton /></template>
      </UDashboardSidebar>
      <UDashboardPanel>
        <template #header>
          <UDashboardNavbar :title="type">
            <template #leading><UDashboardSidebarCollapse /></template>
            <template #right>
              <UInput type="date" :model-value="date" @change="setDate(($event.target as HTMLInputElement).value)" />
              <UButton icon="i-lucide-send" :loading="busy" :disabled="!ready.length" @click="send">إرسال ({{ ready.length }})</UButton>
            </template>
          </UDashboardNavbar>
        </template>
        <template #body>
          <div class="grid grid-cols-2 gap-3">
            <UCard>Sales<div class="text-2xl font-bold">{{ total('sales') }}</div></UCard>
            <UCard>tips<div class="text-2xl font-bold">{{ type === 'بردي' ? total('tips') : 0 }}</div></UCard>
          </div>
          <div class="overflow-auto max-h-[70vh] border border-default rounded-lg">
            <table class="w-full">
              <thead class="sticky top-0 bg-elevated z-10">
                <tr><th v-for="[f, label] in fields" :key="f" class="p-2 text-start">{{ label }}</th><th>الحالة</th><th /></tr>
              </thead>
              <tbody>
                <tr v-for="r in list" :key="r.id" class="border-b-2 border-default" @focusout="leave($event, r)">
                  <td v-for="[f] in fields" :key="f" class="p-1 min-w-28">
                    <UInput class="w-full" :list="f" :aria-label="f"
                      :model-value="focus !== r.id + f && (f === 'sales' || f === 'tips') && r[f].startsWith('=') ? String(calc(r[f])) : r[f]"
                      @update:model-value="edit(r, f, String($event))" @focus="focus = r.id + f" @blur="focus = ''" @keydown.enter.prevent="enter" />
                  </td>
                  <td class="px-2">{{ r.saving ? '⏳' : r.approved ? 'مُرسلة' : r.dirty ? 'لم يُحفظ' : filled(r) ? 'معلقة' : '' }}</td>
                  <td><UButton v-if="filled(r)" icon="i-lucide-trash-2" color="error" variant="ghost" tabindex="-1" aria-label="حذف" @click="remove(r)" /></td>
                </tr>
              </tbody>
            </table>
          </div>
          <datalist id="company"><option v-for="x in lists.companies" :key="x" :value="x" /></datalist>
          <datalist id="guide"><option v-for="x in lists.guides" :key="x" :value="x" /></datalist>
          <datalist id="seller"><option v-for="x in lists.sellers" :key="x" :value="x" /></datalist>
        </template>
      </UDashboardPanel>
    </UDashboardGroup>
  </UApp>
</template>

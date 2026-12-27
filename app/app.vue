<script setup lang="ts">
type Row = Bill & { dirty?: boolean, saving?: boolean }
const toast = useToast()
const date = ref(new Date().toLocaleDateString('en-CA'))
const type = ref(DEFAULTS.types[0]!.name)
const config = ref<Config>(DEFAULTS)
const view = ref('entry')
const pages = [['entry', 'الإدخال', 'i-lucide-pencil'], ['reports', 'التقارير والمعلقة', 'i-lucide-chart-column'], ['admin', 'الإدارة', 'i-lucide-settings']]
const hasTips = computed(() => config.value.types.some(t => t.name === type.value && t.tips))
const rows = ref<Row[]>([])
const lists = ref({ companies: [] as string[], guides: [] as string[], sellers: [] as string[], keys: [] as string[] })
const busy = ref(false)
const focus = ref('')

const list = computed(() => rows.value.filter(r => r.type === type.value))
const fields = computed(() => [
  ['company', 'Company'], ['guide', 'Guide'], ['seller', 'Seller'], ['sales', 'Sales'],
  ...(hasTips.value ? [['tips', 'tips']] : []), ['rate', 'Commission Rate'], ['notes', 'Notes']
] as [keyof Bill, string][])
const filled = (r: Row) => fields.value.some(([f]) => r[f])
const total = (f: 'sales' | 'tips') => list.value.reduce((s, r) => s + calc(r[f]), 0)
const ready = computed(() => list.value.filter(r => !r.approved && !r.dirty && !r.saving && calc(r.sales) > 0
  && lists.value.keys.includes(norm(r.company))))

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
    config.value = d.config
    if (!d.config.types.some((t: { name: string }) => t.name === type.value)) type.value = d.config.types[0].name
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
  if (unsaved()) return fail(new Error('يوجد سطر لم يُحفظ بعد'))
  if (!ready.value.length) {
    const waiting = list.value.filter(r => filled(r) && !r.approved)
    return fail(new Error(!waiting.length ? 'لا توجد فواتير معلقة في هذا القسم والتاريخ'
      : waiting.map(r => `${r.company || 'بدون شركة'}: ${calc(r.sales) > 0 ? 'الشركة غير موجودة في Companies أو بلا Sheet ID' : 'المبلغ ناقص'}`).join(' | ')))
  }
  if (!confirm(`إرسال ${ready.value.length} فاتورة؟`)) return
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
async function copy(items: Row[]) {
  const text = items.map(r => config.value.copy.map(h => String(COLS[h]!(r)).replace(/[\t\n]/g, ' ').replace(/^[=+\-@]/, "'$&")).join('\t')).join('\n')
  try {
    await navigator.clipboard.writeText(text)
    toast.add({ title: `تم نسخ ${items.length}`, color: 'success' })
  } catch (e) { fail(e) }
}
const print = () => window.print()
function go(v: string) {
  if (unsaved()) return fail(new Error('انتظر حفظ كل السطور أولاً'))
  view.value = v
  if (v === 'entry') load()
}
watch(type, addBlank)
onMounted(load)
</script>

<template>
  <UApp>
    <UDashboardGroup>
      <UDashboardSidebar collapsible>
        <b>المبيعات</b>
        <UNavigationMenu orientation="vertical" :items="pages.map(([v, label, icon]) => ({ label, icon, active: view === v, onSelect: () => go(v!) }))" />
        <template #footer><UColorModeButton /></template>
      </UDashboardSidebar>
      <UDashboardPanel>
        <template #header>
          <UDashboardNavbar :title="pages.find(p => p[0] === view)![1]">
            <template #leading><UDashboardSidebarCollapse /></template>
            <template #right>
              <template v-if="view === 'entry'">
              <UInput type="date" :model-value="date" @change="setDate(($event.target as HTMLInputElement).value)" />
              <UButton icon="i-lucide-send" :loading="busy" @click="send">إرسال ({{ ready.length }})</UButton>
              <UButton icon="i-lucide-copy" variant="outline" @click="copy(list.filter(filled))">نسخ الكل</UButton>
              </template>
              <UButton icon="i-lucide-printer" variant="ghost" aria-label="طباعة" @click="print" />
            </template>
          </UDashboardNavbar>
        </template>
        <template #body>
          <ReportPanel v-if="view === 'reports'" />
          <AdminPanel v-else-if="view === 'admin'" />
          <template v-else>
          <div class="flex gap-2">
            <UButton v-for="t in config.types" :key="t.name" :variant="t.name === type ? 'solid' : 'outline'" @click="type = t.name">{{ t.name }}</UButton>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <UCard>Sales<div class="text-2xl font-bold">{{ total('sales') }}</div></UCard>
            <UCard>tips<div class="text-2xl font-bold">{{ hasTips ? total('tips') : 0 }}</div></UCard>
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
                  <td class="whitespace-nowrap"><UButton v-if="filled(r)" icon="i-lucide-copy" variant="ghost" tabindex="-1" aria-label="نسخ" @click="copy([r])" /><UButton v-if="filled(r)" icon="i-lucide-trash-2" color="error" variant="ghost" tabindex="-1" aria-label="حذف" @click="remove(r)" /></td>
                </tr>
              </tbody>
            </table>
          </div>
          <datalist id="company"><option v-for="x in lists.companies" :key="x" :value="x" /></datalist>
          <datalist id="guide"><option v-for="x in lists.guides" :key="x" :value="x" /></datalist>
          <datalist id="seller"><option v-for="x in lists.sellers" :key="x" :value="x" /></datalist>
          </template>
        </template>
      </UDashboardPanel>
    </UDashboardGroup>
  </UApp>
</template>

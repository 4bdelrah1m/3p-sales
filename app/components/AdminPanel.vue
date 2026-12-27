<script setup lang="ts">
const toast = useToast()
const data = ref<any>(null)
const busy = ref(false)
const fail = (e: any) => toast.add({ title: 'خطأ', description: e.data?.message || e.message, color: 'error', duration: 0 })
onMounted(async () => { try { data.value = await $fetch('/api/admin') } catch (e) { fail(e) } })
async function save() {
  busy.value = true
  try {
    await $fetch('/api/admin', { method: 'POST', body: { ...data.value, bills: undefined } })
    toast.add({ title: 'تم الحفظ', color: 'success' })
  } catch (e) { fail(e) }
  busy.value = false
}
</script>

<template>
  <div v-if="data" class="space-y-4">
    <UCard>
      <template #header>الشركات</template>
      <div v-for="(c, i) in data.companies" :key="i" class="flex flex-wrap gap-2 mb-2">
        <UInput v-model="c.name" placeholder="اسم الشركة" />
        <UInput v-model="c.sheet" class="flex-1" placeholder="رابط الشيت أو ID" />
        <UInput v-model="c.aliases" placeholder="أسماء أخرى، مفصولة بفاصلة" />
        <UButton icon="i-lucide-trash-2" color="error" variant="ghost" aria-label="حذف" @click="data.companies.splice(i, 1)" />
      </div>
      <UButton variant="outline" @click="data.companies.push({ name: '', sheet: '', aliases: '' })">+ شركة</UButton>
    </UCard>
    <div class="grid md:grid-cols-2 gap-4">
      <UCard><template #header>المرشدين (اسم في كل سطر)</template><UTextarea v-model="data.guides" class="w-full" :rows="8" /></UCard>
      <UCard><template #header>البائعين (اسم في كل سطر)</template><UTextarea v-model="data.sellers" class="w-full" :rows="8" /></UCard>
    </div>
    <UCard>
      <template #header>الأقسام</template>
      <div v-for="(t, i) in data.config.types" :key="i" class="flex gap-3 mb-2">
        <UInput v-model="t.name" aria-label="القسم" />
        <UCheckbox v-model="t.tips" label="tips" />
        <UButton color="error" variant="ghost" @click="data.config.types.splice(i, 1)">حذف</UButton>
      </div>
      <UButton variant="outline" @click="data.config.types.push({ name: '', tips: false })">+ قسم</UButton>
    </UCard>
    <UCard>
      <template #header>الأعمدة (بترتيب اختيارك)</template>
      <div class="space-y-3">
        <UFormField label="تُرسل للشركات"><USelectMenu v-model="data.config.send" multiple :items="Object.keys(COLS)" class="w-full" /></UFormField>
        <UFormField label="تُنسخ"><USelectMenu v-model="data.config.copy" multiple :items="Object.keys(COLS)" class="w-full" /></UFormField>
        <UFormField label="أول عمود في شيت الشركة (1 = A)"><UInput v-model.number="data.config.start" type="number" /></UFormField>
      </div>
    </UCard>
    <UButton size="lg" :loading="busy" @click="save">حفظ كل الإعدادات</UButton>
  </div>
  <p v-else>جارٍ التحميل…</p>
</template>

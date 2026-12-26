<script setup>
import { ref, onMounted } from 'vue'

const message = ref('Chargement...')

onMounted(async () => {
  const res = await fetch('/api/hello')
  const data = await res.json()
  message.value = data.message
})
</script>

<template>
  <h1>{{ message }}</h1>
</template>
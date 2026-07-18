<script setup lang="ts">
defineOptions({ name: 'UiInput', inheritAttrs: false })
const model = defineModel<string>({ default: '' })
</script>

<template><input v-model="model" class="ui-input" v-bind="$attrs" /></template>

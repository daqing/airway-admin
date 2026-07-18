<script setup lang="ts">
defineOptions({ name: 'UiButton' })

withDefaults(
  defineProps<{
    variant?: 'default' | 'outline' | 'ghost'
    size?: 'default' | 'sm' | 'icon'
    disabled?: boolean
    type?: 'button' | 'submit'
  }>(),
  { variant: 'default', size: 'default', type: 'button' },
)
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    :class="['ui-button', `ui-button--${variant}`, `ui-button--${size}`]"
  >
    <slot />
  </button>
</template>

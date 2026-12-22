<script setup lang="ts">
withDefaults(
  defineProps<{
    /** Visible status text. Pass an empty string for icon-only use in a button. */
    label?: string;
    size?: "sm" | "md" | "lg";
    /** Cover the whole viewport with a brand-tinted backdrop. */
    overlay?: boolean;
    /** Overlay fully hides the page underneath (no see-through placeholder content). */
    opaque?: boolean;
  }>(),
  {
    label: "載入中…",
    size: "md",
    overlay: false,
    opaque: false,
  },
);
</script>

<template>
  <div
    class="loading-spinner"
    :class="[`loading-spinner--${size}`, { 'loading-spinner--overlay': overlay, 'loading-spinner--opaque': overlay && opaque }]"
    role="status"
    aria-live="polite"
    :aria-label="label || '載入中…'"
  >
    <div class="loading-spinner__inner">
      <span class="loading-spinner__ring" aria-hidden="true">
        <span class="loading-spinner__dot" />
      </span>
      <span v-if="label" class="loading-spinner__label">{{ label }}</span>
      <span v-else class="loading-spinner__sr-only">載入中…</span>
    </div>
  </div>
</template>

<style scoped>
.loading-spinner {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #1e3240;
}

.loading-spinner--overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgb(244 247 249 / 88%);
  backdrop-filter: blur(3px);
}

.loading-spinner--opaque {
  background: #f4f7f9;
  backdrop-filter: none;
}

.loading-spinner__inner {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
}

.loading-spinner--overlay .loading-spinner__inner {
  flex-direction: column;
  gap: 0.875rem;
  padding: 1.5rem 1.75rem;
  border: 1px solid #d7e1e8;
  border-radius: 1.25rem;
  background: #fff;
  box-shadow: 0 16px 40px rgb(30 50 64 / 12%);
}

.loading-spinner__ring {
  position: relative;
  display: inline-block;
  flex: none;
  border-radius: 999px;
  border-style: solid;
  border-color: rgb(74 107 93 / 22%);
  border-top-color: #4a6b5d;
  border-right-color: #1e3240;
  animation: loading-spinner-spin 0.8s linear infinite;
}

.loading-spinner--sm .loading-spinner__ring {
  width: 1rem;
  height: 1rem;
  border-width: 2px;
}

.loading-spinner--md .loading-spinner__ring {
  width: 1.75rem;
  height: 1.75rem;
  border-width: 3px;
}

.loading-spinner--lg .loading-spinner__ring {
  width: 2.75rem;
  height: 2.75rem;
  border-width: 4px;
}

.loading-spinner__dot {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 22%;
  height: 22%;
  border-radius: 999px;
  background: #4a6b5d;
  transform: translate(-50%, -50%);
}

.loading-spinner__label {
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
}

.loading-spinner--lg .loading-spinner__label {
  font-size: 0.9375rem;
}

.loading-spinner__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

@keyframes loading-spinner-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .loading-spinner__ring {
    animation: none;
  }
}
</style>

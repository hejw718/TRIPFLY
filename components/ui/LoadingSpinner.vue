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
      <!-- 全頁載入或大型載入：薩摩耶 IP 走路姿勢沿虛線前進 -->
      <span v-if="overlay || size === 'lg'" class="loading-spinner__ip" aria-hidden="true">
        <img src="/illustrations/ip-samoyed-walk.webp" alt="" width="553" height="764" decoding="async" class="loading-spinner__ip-img" />
        <span class="loading-spinner__ip-track" />
      </span>

      <!-- 按鈕內／小型行內載入：維持俐落圓環不撐高按鈕 -->
      <span v-else class="loading-spinner__ring" aria-hidden="true">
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
  color: #3d2c24;
}

.loading-spinner--overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgb(250 248 243 / 88%);
  backdrop-filter: blur(3px);
}

.loading-spinner--opaque {
  background: #faf8f3;
  backdrop-filter: none;
}

.loading-spinner__inner {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
}

.loading-spinner--overlay .loading-spinner__inner {
  flex-direction: column;
  gap: 0.625rem;
  min-width: 14rem;
  padding: 1.25rem 1.75rem;
  border: 2px solid #3d2c24;
  border-radius: 1.25rem;
  background: #ffffff;
  box-shadow: 3px 3px 0 #3d2c24;
}

.loading-spinner__ip {
  position: relative;
  display: block;
  width: 6.5rem;
}
.loading-spinner__ip-img {
  display: block;
  width: 100%;
  height: auto;
  animation: loading-ip-bob 0.55s ease-in-out infinite;
}
.loading-spinner__ip-track {
  display: block;
  height: 3px;
  margin-top: 2px;
  border-radius: 999px;
  background-image: linear-gradient(to right, #5e806c 55%, transparent 45%);
  background-size: 16px 3px;
  animation: loading-ip-track 0.8s linear infinite;
}
@keyframes loading-ip-bob {
  0%, 100% { transform: translateY(0) rotate(-1deg); }
  50% { transform: translateY(-5px) rotate(1deg); }
}
@keyframes loading-ip-track {
  from { background-position-x: 0; }
  to { background-position-x: -16px; }
}
.loading-spinner__train-svg {
  width: 8.5rem;
  height: 3.75rem;
  display: block;
}

.loading-train-body {
  animation: loading-train-bounce 0.55s ease-in-out infinite;
}

.loading-train-track {
  animation: loading-train-track 0.8s linear infinite;
}

.loading-train-puff-1 {
  animation: loading-train-puff 1.2s ease-out infinite;
}

.loading-train-puff-2 {
  animation: loading-train-puff 1.2s ease-out 0.6s infinite;
}

.loading-spinner__ring {
  position: relative;
  display: inline-block;
  flex: none;
  border-radius: 999px;
  border-style: solid;
  border-color: rgb(94 128 108 / 22%);
  border-top-color: #5e806c;
  border-right-color: #3d2c24;
  animation: loading-spinner-spin 0.8s linear infinite;
}

.loading-spinner--sm .loading-spinner__ring {
  width: 1rem;
  height: 1rem;
  border-width: 2px;
}

.loading-spinner--md .loading-spinner__ring {
  width: 1.5rem;
  height: 1.5rem;
  border-width: 2.5px;
}

.loading-spinner__dot {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 22%;
  height: 22%;
  border-radius: 999px;
  background: #5e806c;
  transform: translate(-50%, -50%);
}

.loading-spinner__label {
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}

.loading-spinner--lg .loading-spinner__label {
  font-size: 0.875rem;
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

@keyframes loading-train-bounce {
  0%, 100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-2.5px);
  }
}

@keyframes loading-train-track {
  from {
    stroke-dashoffset: 0;
  }
  to {
    stroke-dashoffset: -28;
  }
}

@keyframes loading-train-puff {
  0% {
    transform: translate(0, 0) scale(0.6);
    opacity: 0;
  }
  35% {
    opacity: 0.9;
  }
  100% {
    transform: translate(-18px, -10px) scale(1.25);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .loading-spinner__ring,
  .loading-spinner__ip-img,
  .loading-spinner__ip-track,
  .loading-train-body,
  .loading-train-track,
  .loading-train-puff-1,
  .loading-train-puff-2 {
    animation: none;
  }
}
</style>

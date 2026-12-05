<!--
  Placeholder shown in place of an emulator's screen until the emulation is
  started: a play button, in an area the same shape as the console's screen
  so the card doesn't jump when the game starts. Shared by the GB/GBC, GBA
  and NES players.
-->
<script setup>
const props = defineProps({
  gameData: Object,
});
const emit = defineEmits(["start"]);

// Screen resolution of each console, for the placeholder's aspect ratio
const SCREEN_RATIO = {
  GB: "160 / 144",
  GBC: "160 / 144",
  GBA: "240 / 160",
  NES: "256 / 240",
};

const aspectRatio = computed(
  () => SCREEN_RATIO[props.gameData?.platform] || SCREEN_RATIO.GB,
);

// Length of the launch animation (see the styles below): the emulation
// starts once it's over, so it's never cut short by a fast ROM load
const LAUNCH_MS = 250;

const launching = ref(false);

function launch() {
  if (launching.value) return;
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (reduceMotion) {
    emit("start");
    return;
  }
  launching.value = true;
  setTimeout(() => emit("start"), LAUNCH_MS);
}
</script>

<template>
  <button
    type="button"
    :class="['emulator-start', { launching }]"
    :style="{ aspectRatio }"
    :disabled="launching"
    :aria-busy="launching"
    @click="launch"
  >
    <span class="play-icon" aria-hidden="true"><i class="pi pi-play"></i></span>
    <span class="label">Click to start the emulation</span>
    <!-- Shown while the ROM is still loading after the animation -->
    <span class="spinner" aria-hidden="true"></span>
  </button>
</template>

<style scoped>
.emulator-start {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.25rem;
  width: 100%;
  padding: 1.5rem;
  border: 0;
  background: transparent;
  color: var(--text-color);
  font: inherit;
  cursor: pointer;
}

.play-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 5rem;
  height: 5rem;
  border-radius: 50%;
  background: var(--primary-color);
  color: var(--primary-color-text);
  transition: transform 0.2s ease;
}

.play-icon .pi {
  font-size: 2rem;
  /* The triangle's visual centre is left of its box */
  margin-left: 0.3rem;
}

.label {
  font-size: 1.1rem;
  font-weight: 600;
}

.emulator-start:hover .play-icon,
.emulator-start:focus-visible .play-icon {
  transform: scale(1.08);
}

.emulator-start:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: -2px;
}

/* Launch animation (LAUNCH_MS long): the button and label fade out, then a
   spinner shows while the ROM is still loading */
.emulator-start.launching {
  cursor: default;
}

.launching .play-icon,
.launching .label {
  animation: fade-out 250ms ease-in forwards;
}

.spinner {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 2rem;
  height: 2rem;
  margin: -1rem 0 0 -1rem;
  border: 3px solid var(--surface-border);
  border-top-color: var(--text-color-secondary);
  border-radius: 50%;
  opacity: 0;
}

.launching .spinner {
  animation:
    fade-in 200ms ease 250ms forwards,
    spin 800ms linear infinite;
}

@keyframes fade-out {
  to {
    opacity: 0;
    transform: scale(0.95);
  }
}

@keyframes fade-in {
  to {
    opacity: 1;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>

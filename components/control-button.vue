<!-- A console button as drawn in the controls table: the d-pad, Start and
     Select, the GBA shoulder buttons, or a round A/B face button -->
<template>
  <svg
    v-if="button == 'D-pad'"
    class="dpad"
    viewBox="0 0 36 36"
    role="img"
    aria-label="D-pad (← ↑ → ↓)"
  >
    <title>D-pad</title>
    <path
      class="dpad-cross"
      d="M13 2h10a1 1 0 0 1 1 1v10h10a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H24v10a1 1 0 0 1-1 1H13a1 1 0 0 1-1-1V23H2a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h10V3a1 1 0 0 1 1-1z"
    />
    <circle class="dpad-centre" cx="18" cy="18" r="3.5" />
    <path
      class="dpad-arrow"
      d="M18 5l3 4h-6zM18 31l-3-4h6zM4 18l4-3v6zM32 18l-4 3v-6z"
    />
  </svg>
  <span v-else-if="button == 'Start' || button == 'Select'" class="ss-key"
    ><span class="ss-dot"></span>{{ button }}</span
  >
  <span
    v-else-if="button == 'L' || button == 'R'"
    :class="['shoulder', button == 'L' ? 'shoulder-l' : 'shoulder-r']"
    >{{ button }}</span
  >
  <Chip v-else class="ab-button">{{ button }}</Chip>
</template>

<script setup>
defineProps({
  // "A", "B", "Start", "Select", "D-pad", "L" or "R"
  button: { type: String, required: true },
});
</script>

<style scoped>
/* Flat greys, the same as the on-screen touch joypad */
.dpad {
  display: block;
  width: 2.75rem;
  height: 2.75rem;
}
.dpad-cross {
  fill: #7a7a7a;
}
.dpad-centre {
  fill: #6a6a6a;
}
.dpad-arrow {
  fill: #e6e6e6;
}

/* Start and Select as on the GBA: a small round button with its label
   printed beside it */
.ss-key {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.1rem;
  text-transform: uppercase;
  color: var(--control-label-color);
}
.ss-dot {
  width: 1rem;
  height: 1rem;
  border-radius: 50%;
  background: #4a4a50;
}

/* GBA shoulder buttons: wide, rounded on the outer top corner where they
   wrap around the console */
.shoulder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3.5rem;
  height: 1.6rem;
  background: #6a6a6a;
  color: #f0f0f0;
  font-weight: 600;
  border-radius: 0.3rem;
}
.shoulder-l {
  border-top-left-radius: 1.2rem;
}
.shoulder-r {
  border-top-right-radius: 1.2rem;
}

.ab-button {
  font-size: 1.25rem !important;
  font-weight: 500 !important;
  background-color: #781641 !important;
  color: rgba(255, 255, 255, 0.87) !important;
  padding: 0 0.4rem !important;
}
</style>

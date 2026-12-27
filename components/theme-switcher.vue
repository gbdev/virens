<template>
  <button
    type="button"
    class="theme-switcher"
    :title="label"
    :aria-label="label"
    @click="setPreference(next)"
  >
    <i :class="['pi', ICONS[preference]]" aria-hidden="true"></i>
    <span class="theme-switcher-label">{{ label }}</span>
  </button>
</template>

<script setup>
const ICONS = { system: "pi-desktop", light: "pi-sun", dark: "pi-moon" };

const { preference, setPreference } = useTheme();

const label = computed(() => `Theme: ${preference.value}`);
const next = computed(() => {
  const index = THEME_PREFERENCES.indexOf(preference.value);
  return THEME_PREFERENCES[(index + 1) % THEME_PREFERENCES.length];
});
</script>

<style scoped>
.theme-switcher {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-color-secondary);
  font-family: "Schibsted Grotesk", var(--font-family);
  cursor: pointer;
  transition:
    color 0.15s,
    background-color 0.15s;
}
.theme-switcher:hover {
  color: var(--text-color);
  background-color: var(--surface-hover);
}
.theme-switcher:focus-visible {
  outline: 0 none;
  box-shadow: var(--focus-ring);
}
.theme-switcher .pi {
  font-size: 1.15rem;
}
.theme-switcher-label {
  display: none;
}

@media (max-width: 991px) {
  .theme-switcher {
    justify-content: flex-start;
    gap: 0.75rem;
    width: 100%;
    padding: 0 0.75rem;
  }
  .theme-switcher-label {
    display: inline;
    font-size: 1.15rem;
    font-weight: 500;
    letter-spacing: 0.1rem;
    text-transform: uppercase;
  }
}
</style>

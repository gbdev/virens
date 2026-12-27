const STORAGE_KEY = "theme";
const LIGHT_QUERY = "(prefers-color-scheme: light)";

export const THEME_PREFERENCES = ["system", "light", "dark"];

export const THEME_INIT_SCRIPT = `(function () {
  var theme;
  try {
    theme = localStorage.getItem("${STORAGE_KEY}");
  } catch (e) {}
  if (theme !== "light" && theme !== "dark") {
    theme = matchMedia("${LIGHT_QUERY}").matches ? "light" : "dark";
  }
  document.documentElement.dataset.theme = theme;
})();`;

function readPreference() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return THEME_PREFERENCES.includes(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

function writePreference(preference) {
  try {
    if (preference === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, preference);
  } catch {}
}

export function useTheme() {
  const preference = useState("themePreference", () => "system");
  let media;

  function apply() {
    const system = media.matches ? "light" : "dark";
    document.documentElement.dataset.theme =
      preference.value === "system" ? system : preference.value;
  }

  function sync() {
    preference.value = readPreference();
    apply();
  }

  function setPreference(value) {
    preference.value = value;
    writePreference(value);
    apply();
  }

  onMounted(() => {
    media = window.matchMedia(LIGHT_QUERY);
    media.addEventListener("change", apply);
    window.addEventListener("storage", sync);
    sync();
  });

  onBeforeUnmount(() => {
    media?.removeEventListener("change", apply);
    window.removeEventListener("storage", sync);
  });

  return { preference, setPreference };
}

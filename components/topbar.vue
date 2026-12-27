<template>
  <div
    :class="[
      'layout-topbar',
      { 'topbar-game-page': onGamePage },
      game && 'platform-' + game.code,
    ]"
  >
    <!-- Phones and tablets, on a game page: back, then the game's name -->
    <button
      v-if="onGamePage"
      type="button"
      class="topbar-back"
      aria-label="Back"
      @click="goBack"
    >
      <i class="pi pi-arrow-left"></i>
    </button>
    <span :class="['layout-topbar-logo', { 'with-game': game }]">
      <a href="/">Homebrew Hub</a>
      <span v-if="game" class="topbar-game">
        <span class="topbar-game-title">{{ game.title }}</span>
        <!-- "A [GAME BOY] game by Jaensche" -->
        <span class="topbar-game-meta">
          <span class="topbar-game-article">{{ game.article }}</span>
          <span class="topbar-game-platform">{{ game.platform }}</span>
          <span class="topbar-game-byline"
            >{{ game.kind
            }}<template v-if="game.developer">
              by {{ game.developer }}</template
            ></span
          >
        </span>
      </span>
    </span>

    <button
      class="p-link layout-topbar-menu-button layout-topbar-button"
      v-styleclass="{
        selector: '@next',
        enterClass: 'hidden',
        enterActiveClass: 'scalein',
        leaveToClass: 'hidden',
        leaveActiveClass: 'fadeout',
        hideOnOutsideClick: true,
      }"
    >
      <i class="pi pi-ellipsis-v"></i>
    </button>
    <ul class="layout-topbar-menu hidden lg:flex origin-top">
      <li>
        <a href="/search" :class="linkClass('/search')">Search</a>
      </li>
      <li class="nav-divider" aria-hidden="true"></li>
      <li v-for="item in sections" :key="item.href">
        <a :href="item.href" :class="linkClass(item.href)">{{ item.label }}</a>
      </li>
      <li class="nav-divider" aria-hidden="true"></li>
      <li>
        <a
          class="nav-link"
          target="_blank"
          href="https://github.com/gbdev/homebrewhub-submit/issues/new?template=submit-game.yml"
          >Submit new game</a
        >
      </li>
      <li><ThemeSwitcher /></li>
    </ul>
  </div>
</template>

<script setup>
const route = useRoute();

// Set by the game page: { title, platform, code, article, kind,
// developer }. The top bar renders before
// the page on the server, so its HTML never has the game: only show it
// once mounted, so hydration matches the server HTML.
const topbarGame = useState("topbarGame", () => null);
const mounted = ref(false);
onMounted(() => {
  mounted.value = true;
});
const game = computed(() => (mounted.value ? topbarGame.value : null));

// Known from the URL, so the same on the server and the client
const onGamePage = computed(() => route.path.startsWith("/game/"));

// Back to the previous page of the site, or home when the game page was
// opened directly
const router = useRouter();
function goBack() {
  if (window.history.state?.back) {
    router.back();
  } else {
    router.push("/");
  }
}

const sections = [
  { label: "Games", href: "/search?typetag=game", typetag: "game" },
  { label: "Demoscene", href: "/search?typetag=demo", typetag: "demo" },
  { label: "Music", href: "/search?typetag=music", typetag: "music" },
  { label: "Tools", href: "/search?typetag=tool", typetag: "tool" },
  { label: "Events", href: "/events" },
];

function isActive(href) {
  const typetag = route.query.typetag;
  const onSearch = mounted.value && route.path === "/search";
  if (href === "/search") {
    return onSearch && (!typetag || typetag === "all");
  }
  if (href === "/events") {
    return route.path === "/events" || route.path.startsWith("/event/");
  }
  const section = sections.find((item) => item.href === href);
  return onSearch && typetag === section?.typetag;
}

function linkClass(href) {
  return ["nav-link", { active: isActive(href) }];
}
</script>

<style>
.layout-topbar-logo a {
  color: var(--text-color);
  font-size: 1.85rem;
  font-family: "Schibsted Grotesk";
  font-weight: 600;
  letter-spacing: -0.02em;
}

.p-button-text {
  color: var(--text-color);
  font-size: 1.1rem;
  text-transform: uppercase;
  letter-spacing: 0.1rem;
  font-weight: 500;
}
</style>

<style scoped>
.topbar-back,
.topbar-game {
  display: none;
}

/* Phones and tablets, on a game page: a taller bar with a back button, a
   small "Homebrew Hub" home link, the game's name, and its console and
   developer, over a line in the console's colours. The page needs no
   other heading above the emulator. */
@media (max-width: 991px) {
  .layout-topbar.topbar-game-page {
    height: 6rem;
    padding: 0 1rem 0 0.75rem;
    gap: 0.75rem;
  }
  .topbar-game-page::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 3px;
    background: var(--platform-gradient, transparent);
  }
  .platform-GB {
    --platform-gradient: linear-gradient(90deg, #9bbc0f, #447144);
  }
  .platform-GBC {
    --platform-gradient: linear-gradient(90deg, #6d6b9e, #9a2257);
  }
  .platform-GBA {
    --platform-gradient: linear-gradient(90deg, #5e48ff, #1e00ff);
  }
  .platform-NES {
    --platform-gradient: linear-gradient(90deg, #ff3b3b, #a80000);
  }
  .topbar-game-page .layout-topbar-menu {
    top: 6rem;
  }

  .topbar-back {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    order: 1;
    width: 2.5rem;
    height: 2.5rem;
    border: 0;
    border-radius: 50%;
    background: var(--surface-hover);
    color: var(--text-color);
    cursor: pointer;
  }
  .topbar-back .pi {
    font-size: 1.1rem;
  }

  .layout-topbar-logo.with-game {
    flex: 1;
    min-width: 0;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 0.2rem;
  }
  .with-game a {
    font-size: 0.7rem;
    font-family: var(--font-family);
    font-weight: 600;
    letter-spacing: 0.15rem;
    text-transform: uppercase;
    color: var(--text-color-secondary);
  }
  .with-game .topbar-game {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    max-width: 100%;
    min-width: 0;
  }
  .topbar-game-title {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-family: "Schibsted Grotesk", var(--font-family);
    font-size: 1.35rem;
    font-weight: 600;
    line-height: 1.1;
    color: var(--text-color);
  }
  .topbar-game-meta {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
  }
  /* Pill with a border in the console's colours */
  .topbar-game-platform {
    flex-shrink: 0;
    padding: 0.05rem 0.5rem;
    border: 1.5px solid transparent;
    border-radius: 999px;
    background:
      linear-gradient(var(--surface-card), var(--surface-card)) padding-box,
      var(--platform-gradient, var(--surface-border)) border-box;
    font-size: 0.65rem;
    font-weight: 700;
    letter-spacing: 0.08rem;
    text-transform: uppercase;
    color: var(--text-color);
  }
  .topbar-game-article {
    flex-shrink: 0;
    font-size: 0.8rem;
    color: var(--text-color-secondary);
  }
  .topbar-game-byline {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    min-width: 0;
    font-size: 0.8rem;
    color: var(--text-color-secondary);
  }
}

.layout-topbar-menu {
  align-items: center;
  gap: 0.25rem;
}

.nav-link {
  position: relative;
  display: block;
  padding: 0.5rem 0.75rem;
  border-radius: 6px;
  color: color-mix(in srgb, var(--surface-900) 75%, transparent);
  font-family: "Schibsted Grotesk", var(--font-family);
  font-size: 1.15rem;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.1rem;
  transition:
    color 0.15s,
    background-color 0.15s;
}

.nav-link:hover {
  color: var(--surface-900);
  background-color: var(--surface-hover);
}

.nav-link.active {
  color: var(--surface-900);
}

/* Underline marking the current page */
.nav-link.active::after {
  content: "";
  position: absolute;
  left: 0.75rem;
  right: 0.75rem;
  bottom: 0.2rem;
  height: 2px;
  border-radius: 1px;
  background-color: var(--primary-color);
}

.nav-divider {
  width: 1px;
  height: 1.25rem;
  margin: 0 0.5rem;
  background-color: var(--surface-border);
}

@media (min-width: 992px) and (max-width: 1150px) {
  .nav-link {
    padding: 0.5rem;
    font-size: 1rem;
    letter-spacing: 0.05rem;
    white-space: nowrap;
  }
}

/* Mobile dropdown: stacked links, dividers become horizontal rules */
@media (max-width: 991px) {
  .layout-topbar-menu {
    align-items: stretch;
  }

  .nav-divider {
    width: auto;
    height: 1px;
    margin: 0.25rem 0;
  }

  .nav-link.active::after {
    left: 0;
    right: auto;
    top: 0.5rem;
    bottom: 0.5rem;
    width: 2px;
    height: auto;
  }
}
</style>

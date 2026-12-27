<!-- Main app template -->
<script setup>
useHead({
  htmlAttrs: { lang: "en" },
  script: [{ innerHTML: THEME_INIT_SCRIPT }],
  link: [
    { rel: "icon", href: "/favicon.ico", sizes: "32x32" },
    { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
  ],
  meta: [
    // Twitter additional stuff
    { name: "twitter:site", content: "@gbdev0" },
    { name: "twitter:card", content: "summary" },
    // Open Graph
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "Homebrew Hub" },
  ],
});
</script>
<template>
  <div>
    <Topbar />
    <div class="layout-main-container">
      <div class="layout-main"><NuxtPage /></div>
      <Footer />
    </div>
  </div>
</template>
<script>
import Footer from "./components/footer.vue";
import Topbar from "./components/topbar.vue";

export default {
  name: "App",
  methods: {
    onWrapperClick() {
      return true;
    },
    onSidebarClick() {
      return true;
    },
  },
};
</script>
<style>
h1,
h2,
h3,
h4,
h5,
.product-name,
.gametitle,
.eventtitle {
  font-family: "Schibsted Grotesk", var(--font-family);
  letter-spacing: -0.01em;
}
h1,
h2,
.product-name,
.gametitle,
.eventtitle {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sitetitle {
  text-decoration: none;
}
.p-menuitem-icon {
  margin: 0 !important;
}
.layout-main-container {
  padding: 7rem 2rem 2rem 2rem;
  max-width: 1800px;
  margin: 0 auto;
}

.card {
  padding: 1.5rem 2rem 0.1rem 2rem;
}
.main-text {
  font-size: 1.3rem;
}
@media (max-width: 576px) {
  .layout-main-container {
    padding: 6rem 0.25rem 2rem 0.25rem;
  }
}
</style>

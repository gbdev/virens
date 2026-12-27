<script setup>
usePageMeta({
  title: "Statistics",
  description:
    "Statistics about the entries on Homebrew Hub, by platform and type.",
});
</script>
<template>
  <div class="grid">
    <div class="col-12">
      <h1 style="text-align: center">Statistics</h1>
    </div>
    <div class="col-12 md:col-6 lg:col-3 xl:col-3">
      <div class="card">
        <div v-if="stats">
          <h3>Entries</h3>
          <NuxtLink
            to="/search"
            class="stats-total"
            :aria-label="`${stats.total} entries`"
            >{{ stats.total }}</NuxtLink
          >
          <table class="stats-table">
            <tbody>
              <tr>
                <td colspan="2">
                  <NuxtLink to="/search?tags=Open+Source" class="stats-row"
                    ><span>Open Source</span
                    ><span class="stats-value">{{
                      stats.tags.oss
                    }}</span></NuxtLink
                  >
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
    <div class="col-12 md:col-6 lg:col-3 xl:col-3">
      <div class="card">
        <div>
          <h3>Platform</h3>
          <table v-if="stats" class="stats-table">
            <tbody>
              <tr>
                <td colspan="2">
                  <NuxtLink to="/search?platform=GB" class="stats-row"
                    ><span>GB</span
                    ><span class="stats-value">{{
                      stats.platforms.gb
                    }}</span></NuxtLink
                  >
                </td>
              </tr>
              <tr>
                <td colspan="2">
                  <NuxtLink to="/search?platform=GBC" class="stats-row"
                    ><span>GBC</span
                    ><span class="stats-value">{{
                      stats.platforms.gbc
                    }}</span></NuxtLink
                  >
                </td>
              </tr>
              <tr>
                <td colspan="2">
                  <NuxtLink to="/search?platform=GBA" class="stats-row"
                    ><span>GBA</span
                    ><span class="stats-value">{{
                      stats.platforms.gba
                    }}</span></NuxtLink
                  >
                </td>
              </tr>
              <tr>
                <td colspan="2">
                  <NuxtLink to="/search?platform=NES" class="stats-row"
                    ><span>NES</span
                    ><span class="stats-value">{{
                      stats.platforms.nes
                    }}</span></NuxtLink
                  >
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
    <div class="col-12 md:col-6 lg:col-3 xl:col-3">
      <div class="card">
        <div>
          <h3>Type</h3>
          <table v-if="stats" class="stats-table">
            <tbody>
              <tr>
                <td colspan="2">
                  <NuxtLink to="/search?typetag=game" class="stats-row"
                    ><span>Game</span
                    ><span class="stats-value">{{
                      stats.typetag.game
                    }}</span></NuxtLink
                  >
                </td>
              </tr>
              <tr>
                <td colspan="2">
                  <NuxtLink to="/search?typetag=demo" class="stats-row"
                    ><span>Demoscene</span
                    ><span class="stats-value">{{
                      stats.typetag.demo
                    }}</span></NuxtLink
                  >
                </td>
              </tr>
              <tr>
                <td colspan="2">
                  <NuxtLink to="/search?typetag=music" class="stats-row"
                    ><span>Music</span
                    ><span class="stats-value">{{
                      stats.typetag.music
                    }}</span></NuxtLink
                  >
                </td>
              </tr>
              <tr>
                <td colspan="2">
                  <NuxtLink to="/search?typetag=tool" class="stats-row"
                    ><span>Tools</span
                    ><span class="stats-value">{{
                      stats.typetag.tools
                    }}</span></NuxtLink
                  >
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>
<script>
export default {
  data() {
    return {
      stats: null,
      entries: [],
    };
  },
  mounted: function () {
    let config = useRuntimeConfig().public;
    fetch(config.BASE_API_URL + "/api/stats")
      .then((response) => response.json())
      .then((data) => {
        this.stats = data;
      });
  },
};
</script>

<style scoped>
.card {
  margin: 10px 10px 20px 10px;
  height: calc(100% - 20px);
  padding-bottom: 0.75rem;
}
.stats-table {
  width: 100%;
  font-size: 1.15rem;
  margin-bottom: 0.5rem;
}
.stats-table td {
  padding: 0.35rem 0;
}
.stats-row {
  display: flex;
  justify-content: space-between;
}
.stats-row,
.stats-total {
  border-radius: 4px;
  color: inherit;
  text-decoration: none;
  transition: color 0.2s;
}
.stats-row:hover,
.stats-total:hover {
  color: var(--primary-color);
}
.stats-row:focus-visible,
.stats-total:focus-visible {
  outline: 2px solid var(--focus-color);
  outline-offset: 2px;
}
.stats-value {
  font-weight: 600;
  font-family: var(--font-family-mono);
}
.stats-total {
  display: block;
  width: fit-content;
  font-size: 3rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
  font-family: var(--font-family-mono);
}
.icon-widget {
  width: 105px;
  color: var(--primary-color);
  transform: rotate(15deg);
  position: relative;
  float: right;
}
</style>

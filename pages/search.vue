<script setup>
// /games, /demos, /music and /tools all redirect here with a typetag, so
// the page metadata follows the selected type.
const route = useRoute();

const PLATFORMS = "Game Boy, Game Boy Color, Game Boy Advance and NES";

const PAGE_META = {
  all: {
    title: "Search",
    description: `Search homebrew games, demos, music and tools for ${PLATFORMS}, playable directly in the browser.`,
  },
  game: {
    title: "Games",
    description: `Browse homebrew games for ${PLATFORMS}. Play them online for free, directly in the browser.`,
  },
  demo: {
    title: "Demoscene",
    description: `Browse demoscene productions for ${PLATFORMS}. Watch them run directly in the browser.`,
  },
  music: {
    title: "Music Cartridges",
    description: `Browse homebrew music cartridges for ${PLATFORMS}. Listen to them online for free, directly in the browser.`,
  },
  tool: {
    title: "Tools",
    description: `Browse homebrew tools and utilities for ${PLATFORMS}, runnable directly in the browser.`,
  },
};

const pageMeta = computed(() => {
  const typetag = String(route.query.typetag || "all").toLowerCase();
  return PAGE_META[typetag] || PAGE_META.all;
});

usePageMeta({
  title: () => pageMeta.value.title,
  description: () => pageMeta.value.description,
});
</script>

<template>
  <div>
    <h5>Filters</h5>
    <div class="filters">
      <div class="filter-platform">
        <div class="p-inputgroup">
          <span class="p-inputgroup-addon"> Platform </span>
          <SelectButton
            @change="handlesearch"
            v-model="selectedPlatform"
            :options="platforms"
            optionLabel="name"
          />
        </div>
      </div>
      <div class="filter-type">
        <div class="p-inputgroup">
          <span class="p-inputgroup-addon"> Type </span>
          <Dropdown
            @change="handlesearch"
            v-model="selectedType"
            :options="types"
            optionLabel="name"
          />
        </div>
      </div>
      <div class="filter-tags">
        <div class="p-inputgroup">
          <span class="p-inputgroup-addon"> Tags </span>
          <MultiSelect
            @change="handlesearch"
            v-model="selectedTags"
            :options="tagOptions"
            optionLabel="label"
            placeholder="Select Tags"
            display="chip"
            optionGroupLabel="label"
            optionGroupChildren="items"
          />
        </div>
      </div>
      <div class="filter-text">
        <div class="p-inputgroup">
          <span class="p-inputgroup-addon"> Author </span>
          <InputText
            @input="onTextInput"
            @keyup.enter="handlesearch()"
            v-model="developerQuery"
            placeholder="Name"
          />
        </div>
      </div>
      <div class="filter-text">
        <div class="p-inputgroup">
          <span class="p-inputgroup-addon"> Title </span>
          <InputText
            @input="onTextInput"
            @keyup.enter="handlesearch()"
            v-model="textQuery"
            placeholder="Text query"
          />
        </div>
      </div>
      <div class="filter-actions">
        <div class="p-inputgroup">
          <Button
            label="Reset"
            class="p-button-outlined"
            @click="resetsearch()"
          />
          <Button
            label="Search"
            icon="pi pi-search"
            iconPos="right"
            class="p-button"
            @click="handlesearch()"
          />
        </div>
      </div>
    </div>
    <div :aria-busy="entries == null && !failed">
      <div class="results-header">
        <h5>{{ resultsTitle }}</h5>
        <div class="view-switcher">
          <Dropdown
            v-if="view != 'table'"
            @change="handlesort"
            v-model="selectedSort"
            :options="sorts"
            optionLabel="name"
            aria-label="Sort by"
            class="sort-dropdown"
          />
          <Button
            icon="pi pi-th-large"
            v-tooltip.top="'Grid view'"
            aria-label="Grid view"
            :class="['p-button-text', { active: view == 'grid' }]"
            @click="setView('grid')"
          />
          <Button
            icon="pi pi-list"
            v-tooltip.top="'Table view'"
            aria-label="Table view"
            :class="['p-button-text', { active: view == 'table' }]"
            @click="setView('table')"
          />
        </div>
      </div>

      <div v-if="failed">
        Something went wrong while loading the results.
        <a href="#" @click.prevent="fetchEntries">Try again?</a>
      </div>
      <ResultsSkeleton v-else-if="entries == null" :view="view" />
      <template v-else>
        <div v-if="entries.length == 0">
          Welp, it looks like there are no results matching your query.
          <a href="#" @click="resetsearch">Reset?</a>
        </div>
        <EntryTable
          v-if="view == 'table'"
          :key="selectedSort.code"
          :entries="sortedEntries"
          :first="first"
          :rows="tableRows"
          @update:first="onFirst"
          @update:rows="onRows"
        />
        <List
          v-else
          :entries="sortedEntries"
          :first="first"
          @update:first="onFirst"
        />
      </template>
    </div>
  </div>
</template>
<script>
import List from "../components/list";
import EntryTable from "../components/entry-table";
import ResultsSkeleton from "../components/results-skeleton";

const VIEW_STORAGE_KEY = "hh-search-view";

// Entries per page in the grid view, and the table view's rows per page
const GRID_ROWS = 18;
const TABLE_ROWS = 50;
const TABLE_ROWS_OPTIONS = [25, 50, 100];

// A comparable form of a URL query, so the same search gives the same key
// however it's written: a single value or a one-element array, tag casing
// (the API ignores it) and parameter order
function queryKey(query) {
  return JSON.stringify(
    Object.keys(query)
      .sort()
      .map((key) => {
        const values = Array.isArray(query[key]) ? query[key] : [query[key]];
        return [
          key,
          values.map((v) =>
            key == "tags" ? String(v).toLowerCase() : String(v),
          ),
        ];
      })
      .filter(([, values]) => values.length > 0),
  );
}

const SORTS = [
  { name: "Default order", code: "default" },
  { name: "Newest first", code: "newest" },
  { name: "Oldest first", code: "oldest" },
];

export default {
  computed: {
    resultsTitle: function () {
      if (this.failed) return "Results";
      if (this.entries == null) return "Loading…";
      return `${this.entries.length} ${this.entries.length == 1 ? "Result" : "Results"}`;
    },
    sortedEntries: function () {
      const { code } = this.selectedSort;
      return code == "default"
        ? this.entries
        : sortByDate(this.entries, code == "newest");
    },
  },
  methods: {
    handlesort: function () {
      this.typing = false;
      this.first = 0;
      this.syncUrl("push");
    },
    setView: function (view) {
      if (view == this.view) return;
      this.view = view;
      // Pages differ in size between the views, so start again from the
      // first one. The view itself isn't in the URL, so don't add an entry.
      this.first = 0;
      this.syncUrl("replace");
      try {
        localStorage.setItem(VIEW_STORAGE_KEY, view);
      } catch (e) {
        // Storage unavailable (e.g. private mode), the choice just won't stick
      }
    },
    // Find the dropdown option for a tag, ignoring case (tags in the
    // database aren't consistently cased, and the API matches any case).
    // Tags without a predefined option get one in an "Other" group, so any
    // tag can be searched from the URL (e.g. links from the game page).
    extractSelectableTags(value) {
      const wanted = value.toLowerCase();
      for (const group of this.tagOptions) {
        const match = group.items.find(
          (item) => item.value.toLowerCase() === wanted,
        );
        if (match) return match; // { label: "...", value: "..." }
      }
      let other = this.tagOptions.find((group) => group.code === "other");
      if (!other) {
        other = { label: "Other", code: "other", items: [] };
        this.tagOptions.push(other);
      }
      const option = { label: value, value: value };
      other.items.push(option);
      return option;
    },
    resetsearch: function () {
      this.selectedPlatform = null;
      this.textQuery = null;
      this.developerQuery = null;
      this.selectedType = { name: "All", code: "all" };
      this.selectedTags = [];
      this.handlesearch();
    },
    // A filter changed: go back to the first page, run the search and record
    // it as a new history entry
    handlesearch: function () {
      this.typing = false;
      this.first = 0;
      this.fetchEntries();
      this.syncUrl("push");
    },
    // Typing in the title box searches on every keystroke, but the whole
    // query should take a single history entry, not one per character
    onTextInput: function () {
      this.first = 0;
      this.fetchEntries();
      this.syncUrl(this.typing ? "replace" : "push");
      this.typing = true;
    },
    // The paginator moved (page change, or table sorting resetting it)
    onFirst: function (first) {
      this.typing = false;
      this.first = first;
      this.scheduleSync();
    },
    // Rows per page changed in the table view: the paginator emits both the
    // new first row and the new rows, so record them as one history entry
    onRows: function (rows) {
      this.typing = false;
      this.tableRows = rows;
      this.scheduleSync();
    },
    scheduleSync: function () {
      if (this.syncScheduled) return;
      this.syncScheduled = true;
      this.$nextTick(() => {
        this.syncScheduled = false;
        this.syncUrl("push");
      });
    },
    rowsPerPage: function () {
      return this.view == "table" ? this.tableRows : GRID_ROWS;
    },
    // The API parameters for the selected filters
    filterParams: function () {
      const params = {};
      if (this.selectedPlatform) {
        params.platform = this.selectedPlatform.code;
      }
      if (this.selectedTags.length > 0) {
        params.tags = this.selectedTags.map((tagobj) => tagobj.value);
      }
      if (this.selectedType.code != "all") {
        params.typetag = this.selectedType.code;
      }
      if (this.textQuery) {
        params.q = this.textQuery;
      }
      if (this.developerQuery) {
        params.developer = this.developerQuery;
      }
      return params;
    },
    // The URL query for the current state: the filters plus the page (and
    // the rows per page, which only the table view lets you change)
    buildQuery: function () {
      const query = this.filterParams();
      if (this.selectedSort.code != "default") {
        query.sort = this.selectedSort.code;
      }
      const page = Math.floor(this.first / this.rowsPerPage()) + 1;
      if (page > 1) {
        query.page = String(page);
      }
      if (this.view == "table" && this.tableRows != TABLE_ROWS) {
        query.rows = String(this.tableRows);
      }
      return query;
    },
    syncUrl: function (mode) {
      const query = this.buildQuery();
      // Nothing to record if the URL already says the same
      if (queryKey(query) == queryKey(this.$route.query)) return;
      this.$router[mode]({ query });
    },
    fetchEntries: function () {
      const config = useRuntimeConfig().public;
      const { developer, ...apiParams } = this.filterParams();
      const params = new URLSearchParams({ results: 10000, ...apiParams });
      // Responses can arrive out of order (e.g. while typing): only the
      // latest request gets to set the results
      const request = ++this.lastRequest;
      this.failed = false;
      fetch(config.BASE_API_URL + "/api/search?" + params)
        .then((response) => response.json())
        .then((data) => {
          if (request != this.lastRequest) return;
          this.entries = data["entries"].filter((entry) =>
            matchesDeveloper(entry.developer, developer),
          );
          // A page past the end of the results (e.g. an old link) shows the
          // last page instead
          const perPage = this.rowsPerPage();
          if (this.first > 0 && this.first >= this.entries.length) {
            this.first =
              Math.max(0, Math.ceil(this.entries.length / perPage) - 1) *
              perPage;
            this.syncUrl("replace");
          }
        })
        .catch(() => {
          if (request != this.lastRequest) return;
          this.entries = null;
          this.failed = true;
        });
    },
    // Set every filter, the page and the rows per page from the URL query,
    // ignoring values that aren't valid
    setSearchParameters: function (query) {
      const one = (value) => (Array.isArray(value) ? value[0] : value);
      this.textQuery = one(query.q) || null;
      this.developerQuery = one(query.developer) || null;

      this.selectedPlatform = null;
      const platform = String(one(query.platform) || "").toUpperCase();
      if (["GB", "GBC", "GBA", "NES"].includes(platform)) {
        this.selectedPlatform = { name: platform, code: platform };
      }

      this.selectedType = { name: "All", code: "all" };
      const typetag = String(one(query.typetag) || "").toLowerCase();
      const type = this.types.find((option) => option.code == typetag);
      if (type) {
        this.selectedType = type;
      }

      this.selectedTags = [];
      if (query.tags) {
        const { tags } = query;
        // Normalise to an array, since when only one tag is passed it's a
        // string, and accept comma-separated tags too (as the API does)
        const tagList = (Array.isArray(tags) ? tags : [tags])
          .flatMap((tag) => String(tag).split(","))
          .map((tag) => tag.trim())
          .filter((tag) => tag);
        tagList.forEach((tag) => {
          const selectedTag = this.extractSelectableTags(tag);
          if (!this.selectedTags.includes(selectedTag)) {
            this.selectedTags.push(selectedTag);
          }
        });
      }

      const sort = String(one(query.sort) || "").toLowerCase();
      this.selectedSort =
        SORTS.find((option) => option.code == sort) || SORTS[0];

      this.tableRows = TABLE_ROWS;
      const rows = parseInt(one(query.rows), 10);
      if (TABLE_ROWS_OPTIONS.includes(rows)) {
        this.tableRows = rows;
      }

      const page = parseInt(one(query.page), 10);
      this.first = page > 1 ? (page - 1) * this.rowsPerPage() : 0;
    },
  },
  watch: {
    // Back/forward (or a link to another search) changed the URL: show what
    // it describes. URL changes made by this page already match its state.
    "$route.query": function (query) {
      if (this.$route.path != "/search") return;
      if (queryKey(query) == queryKey(this.buildQuery())) return;
      this.typing = false;
      this.setSearchParameters(query);
      this.fetchEntries();
    },
  },
  mounted: function () {
    try {
      if (localStorage.getItem(VIEW_STORAGE_KEY) == "table") {
        this.view = "table";
      }
    } catch (e) {
      // Storage unavailable, keep the default grid view
    }
    this.setSearchParameters(this.$route.query);
    this.fetchEntries();
    // Normalise the URL (e.g. tag casing) without adding a history entry
    this.syncUrl("replace");
  },
  data() {
    return {
      entries: null,
      failed: false,
      view: "grid",
      first: 0,
      tableRows: TABLE_ROWS,
      typing: false,
      syncScheduled: false,
      lastRequest: 0,
      selectedPlatform: null,
      textQuery: null,
      developerQuery: null,
      platforms: [
        { name: "GB", code: "GB" },
        { name: "GBC", code: "GBC" },
        { name: "GBA", code: "GBA" },
        { name: "NES", code: "NES" },
      ],
      sorts: SORTS,
      selectedSort: SORTS[0],
      selectedType: { name: "All", code: "all" },
      types: [
        { name: "All", code: "all" },
        { name: "Game", code: "game" },
        { name: "Demoscene", code: "demo" },
        { name: "Music", code: "music" },
        { name: "Tool", code: "tool" },
      ],
      selectedTags: [],
      tagOptions: [
        {
          label: "Gameplay",
          code: "gameplay",
          items: [
            { label: "Open Source", value: "Open Source" },
            { label: "RPG", value: "RPG" },
            { label: "Action", value: "Action" },
            { label: "Puzzle", value: "Puzzle" },
            { label: "Platform", value: "Platform" },
          ],
        },
        {
          label: "Events",
          code: "events",
          items: [
            { label: "GBAX2003", value: "event:gbax2003" },
            { label: "2004Mbit", value: "2004Mbit" },
            { label: "GBA Jam 2021", value: "gbajam21" },
            { label: "GBA Winter Jam 2021", value: "gba-winter-jam-2021" },
            { label: "GBA Jam 2022", value: "gbajam22" },
            { label: "GBA Winter Jam 2023", value: "event:gbawinterjam23" },
            { label: "GBA Jam 2024", value: "event:gbajam24" },
            { label: "GB Compo 21", value: "gbcompo21" },
            { label: "GB Compo 21 - Finalists", value: "gbcompo21-shortlist" },
            { label: "GB Showdown 2022", value: "gb-showdown-22" },
            { label: "GB Compo 23", value: "event:gbcompo23" },
            { label: "GB Compo 25", value: "event:gbcompo25" },
          ],
        },
      ],
    };
  },
  components: { List, EntryTable, ResultsSkeleton },
};
</script>
<style scoped>
.results-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2px;
}
.view-switcher {
  display: flex;
  align-items: center;
}
.sort-dropdown {
  margin-right: 0.5rem;
}
.view-switcher .p-button {
  color: var(--text-color-secondary);
}
.view-switcher .p-button.active {
  color: var(--primary-color);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}
.filter-platform,
.filter-actions {
  flex: none;
}
.filter-type {
  flex: 0 0 13rem;
}
.filter-tags {
  flex: 2 1 16rem;
  min-width: 0;
}
.filter-text {
  flex: 1 1 13rem;
  min-width: 0;
}
.p-inputgroup-addon {
  flex-shrink: 0;
}
.filters :deep(.p-selectbutton) {
  display: flex;
}
.filters :deep(.p-selectbutton .p-button) {
  border: 2px solid transparent;
  padding: calc(0.5rem - 1px) calc(0.75rem - 1px);
}
.filters :deep(.p-multiselect),
.filters :deep(.p-inputtext) {
  min-width: 0;
}
@media (max-width: 575px) {
  .filter-platform,
  .filter-type,
  .filter-tags,
  .filter-text,
  .filter-actions {
    flex: 1 1 100%;
  }
  .filter-platform :deep(.p-selectbutton),
  .filter-platform :deep(.p-selectbutton .p-button),
  .filter-actions .p-button {
    flex: 1;
  }
}

/* Platform buttons share the same border color as their background, so
   adjacent buttons visually merge. A painted divider (box-shadow, not a
   layout border) reliably shows a seam regardless of border-collapsing. */
:deep(.p-selectbutton .p-button:not(:last-child)) {
  box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.3);
}
/* ...but not right next to the selected button, so its color isn't
   interrupted by the divider on either side. */
:deep(.p-selectbutton .p-button:has(+ .p-highlight)) {
  box-shadow: none;
}

/* Color each platform button when selected, matching the platform tag
   colors used on the game page. Order follows the "platforms" options. */
:deep(.p-selectbutton .p-button:nth-child(1).p-highlight) {
  border: solid 2px transparent;
  background-image: linear-gradient(
      rgba(255, 255, 255, 0),
      rgba(255, 255, 255, 0)
    ),
    linear-gradient(101deg, #9bbc0f, #447144);
  background-origin: border-box;
  background-clip: content-box, border-box;
  box-shadow: 2px 1000px 1px var(--surface-d) inset;
  color: var(--surface-900);
}
:deep(.p-selectbutton .p-button:nth-child(2).p-highlight) {
  border: solid 2px transparent;
  background-image: linear-gradient(
      rgba(255, 255, 255, 0),
      rgba(255, 255, 255, 0)
    ),
    linear-gradient(101deg, #6d6b9e, #9a2257);
  background-origin: border-box;
  background-clip: content-box, border-box;
  box-shadow: 2px 1000px 1px var(--surface-d) inset;
  color: var(--surface-900);
}
:deep(.p-selectbutton .p-button:nth-child(3).p-highlight) {
  border: solid 2px transparent;
  background-image: linear-gradient(
      rgba(255, 255, 255, 0),
      rgba(255, 255, 255, 0)
    ),
    linear-gradient(101deg, #5e48ff, #1e00ff);
  background-origin: border-box;
  background-clip: content-box, border-box;
  box-shadow: 2px 1000px 1px var(--surface-d) inset;
  color: var(--surface-900);
}
:deep(.p-selectbutton .p-button:nth-child(4).p-highlight) {
  border: solid 2px transparent;
  background-image: linear-gradient(
      rgba(255, 255, 255, 0),
      rgba(255, 255, 255, 0)
    ),
    linear-gradient(101deg, #ff0000, #a30000);
  background-origin: border-box;
  background-clip: content-box, border-box;
  box-shadow: 2px 1000px 1px var(--surface-d) inset;
  color: var(--surface-900);
}
</style>

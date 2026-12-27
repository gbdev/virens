<script setup>
usePageMeta({
  title: "Events",
  description:
    "Browse homebrew development events for Game Boy, Game Boy Color, Game Boy Advance and NES: game jams, competitions and their entries.",
});

const route = useRoute();
const router = useRouter();
const searchUrl =
  useRuntimeConfig().public.BASE_API_URL + "/api/search/events?";

const textQuery = ref(null);

const { data } = await useFetch(searchUrl + "results=10000");
const events = ref(data.value?.events ?? null);

function resetsearch() {
  textQuery.value = null;
  handlesearch();
}

async function handlesearch() {
  const params = textQuery.value ? { title: textQuery.value } : {};
  router.push({ query: params });

  const response = await fetch(
    searchUrl + new URLSearchParams({ results: 10000, ...params }),
  );
  events.value = (await response.json()).events;
}

onMounted(() => {
  if (route.query.title) textQuery.value = route.query.title;
  handlesearch();
});
</script>

<template>
  <div>
    <h5>Filters</h5>
    <div class="grid p-fluid">
      <div class="col-12 md:col-4 xl:col-3">
        <div class="p-inputgroup">
          <span class="p-inputgroup-addon"> Name </span>
          <InputText
            @input="handlesearch"
            @keyup.enter="handlesearch()"
            v-model="textQuery"
            placeholder="Text query"
          />
        </div>
      </div>
      <div class="col-12 lg:col-2 md:col-3">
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
    <br />
    <div v-if="events != null">
      <h5>{{ events.length }} Results</h5>

      <div v-if="events.length == 0">
        Welp, it looks like there are no events matching your query.
        <a href="#" @click="resetsearch">Reset?</a>
      </div>
      <EventList :entries="events" />
    </div>
  </div>
</template>
<style scoped>
.p-inputgroup-addon {
  flex-shrink: 0;
}
</style>

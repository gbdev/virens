<script setup>
const route = useRoute();
const a = route.params;
const config = useRuntimeConfig().public;

let url = config.BASE_API_URL + "/api/search?results=2000";

var pagetitle = "Music";

if (route.name == "music") {
  url = config.BASE_API_URL + "/api/search?typetag=music&results=1000";
  pagetitle = "Music";
} else if (route.name == "demos") {
  url = config.BASE_API_URL + "/api/search?typetag=demo&results=1000";
  pagetitle = "Demoscene";
} else if (route.name == "tools") {
  url = config.BASE_API_URL + "/api/search?typetag=tool&results=1000";
  pagetitle = "Tools";
} else if (route.name == "gbcompo21") {
  url = config.BASE_API_URL + "/api/search?tags=gbcompo21&results=1000";
  pagetitle = "GBCompo21";
} else if (route.name == "gba") {
  url = config.BASE_API_URL + "/api/search?platform=GBA&results=1000";
  pagetitle = "Game Boy Advance";
} else if (route.name == "gbajam22") {
  url = config.BASE_API_URL + "/api/search?tags=gbajam22&results=1000";
  pagetitle = "GBA Jam 2022";
} else {
  url = config.BASE_API_URL + "/api/search?typetag=game&results=1000";
  pagetitle = "Games";
}
const { data } = await useFetch(url);

const entries = data.value["entries"];
const total_entries = data.value["results"];

usePageMeta({
  title: pagetitle,
  description: `${pagetitle}: ${total_entries} homebrew entries, playable directly in the browser.`,
});
</script>

<template>
  <List :entries="entries" />
</template>

<script>
import List from "../components/list";
</script>

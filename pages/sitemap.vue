<script setup>
const config = useRuntimeConfig().public;

const { data } = await useFetch(
  config.BASE_API_URL + "/api/search?results=2000",
);

const entries = data.value["entries"];
const total_entries = data.value["results"];

usePageMeta({
  title: "Sitemap",
  description:
    "Every game, demo, music cartridge and tool available on Homebrew Hub.",
});
</script>

<template>
  <li v-for="item in entries">
    <a :href="'/game/' + item.slug"> {{ item.slug }} </a>
  </li>
</template>

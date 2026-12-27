<script setup>
defineProps({
  view: {
    type: String,
    default: "grid",
  },
});
</script>

<template>
  <div aria-hidden="true">
    <div v-if="view == 'table'" class="skeleton-table">
      <Skeleton v-for="n in 15" :key="n" height="2rem" />
    </div>
    <div v-else class="grid grid-nogutter">
      <div v-for="n in 18" :key="n" class="col-12 sm:col-6 lg:col-3 xl:col-2">
        <div class="skeleton-card">
          <Skeleton class="skeleton-image" height="auto" borderRadius="0" />
          <div class="skeleton-title">
            <Skeleton width="70%" height="1.35rem" />
          </div>
          <div class="skeleton-developer">
            <Skeleton width="45%" height="0.9rem" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.skeleton-table {
  display: grid;
  gap: 0.25rem;
}
.skeleton-card {
  margin: 0.5rem;
  background: var(--surface-e);
  border: 1px solid var(--surface-d);
  border-radius: 4px;
  overflow: hidden;
}
.skeleton-image {
  aspect-ratio: 1.1;
  margin-bottom: 1rem;
}
.skeleton-title,
.skeleton-developer {
  display: flex;
  justify-content: center;
}
.skeleton-title {
  height: 2.3rem;
}
.skeleton-developer {
  height: 1.25rem;
  margin-bottom: 0.75rem;
}
</style>

const SITE_URL = "https://hh.gbdev.io";

const DESCRIPTION_LENGTH = 160;

export function truncateDescription(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= DESCRIPTION_LENGTH) return clean;
  const cut = clean.slice(0, DESCRIPTION_LENGTH - 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:.-]+$/, "") + "…";
}

export function usePageMeta({
  title,
  description,
  image,
  imageAlt,
  structuredData,
}) {
  const read = (value) => (typeof value === "function" ? value() : value);
  const url = SITE_URL + useRoute().path.replace(/\/*$/, "/");
  const meta = [
    { name: "description", content: () => read(description) },
    { property: "og:title", content: () => read(title) },
    { property: "og:description", content: () => read(description) },
    { property: "og:url", content: url },
  ];
  if (image) {
    meta.push(
      { property: "og:image", content: image },
      { property: "og:image:alt", content: imageAlt },
      { name: "twitter:card", content: "summary_large_image" },
    );
  }
  const script = [];
  if (structuredData) {
    const json = { "@context": "https://schema.org", ...structuredData, url };
    script.push({
      type: "application/ld+json",
      innerHTML: JSON.stringify(json).replace(/</g, "\\u003c"),
    });
  }
  useHead({
    title: () => {
      const text = read(title);
      return text == "Homebrew Hub" ? text : text + " - Homebrew Hub";
    },
    link: [{ rel: "canonical", href: url }],
    meta,
    script,
  });
}

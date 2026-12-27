<!--
  The main game view. Fetches metadata about the entry and renders the game details. Loads the Emulator component passing game data to it.
-->
<script setup>
import { useConnectedGamepads, gamepadLabel } from "~/composables/gamepad.js";
const route = useRoute();
const config = useRuntimeConfig().public;

const url = config.BASE_API_URL + "/api/entry/" + route.params.slug + ".json";
// Fetch the requested game manifest from the API
const { data } = await useFetch(url);
const game = data.value;

const images = [];
data.value.screenshots.forEach((url) => {
  images.push({
    itemImageSrc:
      config.BASE_API_URL +
      "/static/" +
      game.basepath +
      "/entries/" +
      game.slug +
      "/" +
      url,
    thumbnailImageSrc:
      config.BASE_API_URL +
      "/static/" +
      game.basepath +
      "/entries/" +
      game.slug +
      "/" +
      url,
  });
});

/* Date conversion */

const dateString = formatEntryDate(game.date);

/* Head metadata */

const gametitle = data.value.title;

const developerList = normalizeDevelopers(game.developer);

const developer = developerList
  .map((dev) => dev.name + (dev.role ? ` (${dev.role})` : ""))
  .join(", ");

const downloadRomTooltip =
  {
    GB: "Use an emulator like Emulicious or SameBoy to play downloaded ROMs",
    GBC: "Use an emulator like Emulicious or SameBoy to play downloaded ROMs",
    GBA: "Use an emulator like mGBA to play downloaded ROMs",
    NES: "Use an emulator like Mesen to play downloaded ROMs",
  }[game.platform] || "Use an emulator to play downloaded ROMs";

const platformName =
  {
    GB: "Game Boy",
    GBC: "Game Boy Color",
    GBA: "Game Boy Advance",
    NES: "NES",
  }[game.platform] || "Game Boy";

let screenshot_url = "";

if (game.screenshots[0]) {
  screenshot_url =
    config.BASE_API_URL +
    "/static/" +
    game.basepath +
    "/entries/" +
    game.slug +
    "/" +
    encodeURIComponent(game.screenshots[0]);
}

let rom_endpoint = "";

// Prefer the file marked "default"; fall back to the first playable
// file if none is marked default. Also handle manifests omitting "playable"
// entirely, so fall back to considering all files in that case.
const playableFiles = game.files.filter((file) => file.playable);
const candidateFiles = playableFiles.length ? playableFiles : game.files;
const romFile =
  candidateFiles.find((file) => file.default) || candidateFiles[0];

// Some entries ship no ROM at all (e.g. only a link to an external download)
const hasRom = !!romFile;

// Connected gamepads: named in the Controls card, which then gets a column
// with the first one's buttons
const gamepads = useConnectedGamepads();

// On phones and tablets the top bar names the game (see topbar.vue)
const topbarGame = useState("topbarGame", () => null);
topbarGame.value = {
  title: game.title,
  platform: platformName,
  code: game.platform,
  // Read as "A [Game Boy] game by ...": "An NES", the others take "A"
  article: game.platform == "NES" ? "An" : "A",
  kind:
    {
      game: "game",
      demo: "demo",
      music: "music cartridge",
      tool: "tool",
    }[game.typetag] || "homebrew",
  developer: developerList.map((dev) => dev.name).join(", "),
};
onBeforeUnmount(() => {
  topbarGame.value = null;
});

if (hasRom) {
  rom_endpoint =
    config.BASE_API_URL +
    "/static/" +
    game.basepath +
    "/entries/" +
    game.slug +
    "/" +
    romFile.filename;
}

// Everything else shipped with the entry: archives, other versions, manuals..
const otherFiles = game.files
  .filter((file) => file !== romFile)
  .map((file) => ({
    name: file.filename.split("/").pop(),
    description: file.description,
    url:
      config.BASE_API_URL +
      "/static/" +
      game.basepath +
      "/entries/" +
      game.slug +
      "/" +
      file.filename.split("/").map(encodeURIComponent).join("/"),
  }));

const article = game.platform == "NES" ? "An" : "A";
const kind =
  {
    demo: "homebrew demo",
    music: "music cartridge",
    tool: "homebrew tool",
  }[game.typetag] || "homebrew game";
const callToAction =
  {
    demo: "Watch it online for free.",
    music: "Listen online for free.",
    tool: "Run it online for free.",
  }[game.typetag] || "Play online for free.";

const description = truncateDescription(
  `${article} ${platformName} ${kind}` +
    (developer ? ` by ${developer}.` : ".") +
    (hasRom ? ` ${callToAction}` : "") +
    (game.description ? ` ${game.description}` : ""),
);

usePageMeta({
  title: gametitle,
  description,
  image: screenshot_url,
  imageAlt: `${gametitle} screenshot`,
  structuredData: {
    "@type":
      { demo: "CreativeWork", music: "MusicRecording", tool: "WebApplication" }[
        game.typetag
      ] || "VideoGame",
    name: gametitle,
    description,
    image: screenshot_url || undefined,
    author: developerList.length
      ? developerList.map((dev) => ({ "@type": "Person", name: dev.name }))
      : undefined,
    datePublished: /^\d{4}(-\d\d){0,2}(T|$)/.test(game.date)
      ? game.date
      : undefined,
    gamePlatform:
      !game.typetag || game.typetag == "game" ? platformName : undefined,
  },
});
</script>

<template>
  <Dialog
    :modal="true"
    position="left"
    :dismissableMask="true"
    header="''Developed with'' info"
    v-model:visible="display"
  >
    <p>
      This information is provided by
      <a href="https://github.com/bbbbbr/gbtoolsid" target="_blank">gbtoolsid</a
      >, a tool which <i>attempts</i> to detect the tools used to develop a Game
      Boy ROM through binary fingerprints.
    </p>
    <p>
      Game engine (e.g. GB Studio), Audio driver (e.g. Carillon Player),
      Toolchain (e.g. GBDK) and Sound FX driver (e.g. FX Hammer) can be
      identified.
    </p>
    <p>
      If the line is not present, the tool returned no results. Please report
      any bug or failed detection in the repository.
    </p>
  </Dialog>
  <div class="grid">
    <!-- Spacer centring the columns on wide screens only -->
    <div v-if="hasRom" class="hidden xl:block xl:col-1"></div>
    <div v-if="hasRom" class="col-12 lg:col-6 xl:col-5 emulator-column">
      <div class="card mb-0 emulator-card">
        <h3 class="additional-padding emulator-heading">Emulator</h3>
        <ClientOnly>
          <template v-if="game.platform == 'GBA'">
            <Medusa :gameData="game" :romEndpoint="rom_endpoint" />
          </template>
          <template v-else-if="game.platform == 'NES'">
            <Nes :gameData="game" :romEndpoint="rom_endpoint" />
          </template>
          <template v-else>
            <Emulator :gameData="game" :romEndpoint="rom_endpoint" />
          </template>
        </ClientOnly>
      </div>
      <!-- The GB/GBC and GBA players put their on-screen joypad card here -->
      <div id="touch-controls"></div>
      <br />
      <div class="card mb-0" v-if="!touchEnabled || game.platform == 'NES'">
        <h3>Controls</h3>
        <!-- GB, GBC and NES share the same keys, GBA has its own; the header
             names the console -->
        <DataTable
          :value="game.platform == 'GBA' ? controls_gba : controls"
          responsiveLayout="scroll"
        >
          <Column field="gb" :header="platformName"
            ><template #body="slotProps"
              ><ControlButton :button="slotProps.data.gb" /></template
          ></Column>
          <Column field="kb" header="Keyboard"></Column>
          <Column
            v-if="gamepads.length && game.platform != 'NES'"
            header="Gamepad"
            ><template #body="slotProps">{{
              gamepadLabel(gamepads[0].family, slotProps.data.gb)
            }}</template></Column
          >
        </DataTable>
        <!-- Gamepads (the NES player doesn't read them): connected ones by
             name, otherwise how to connect one -->
        <p
          v-if="game.platform != 'NES'"
          :class="['gamepad-note', { connected: gamepads.length }]"
          aria-live="polite"
        >
          <template v-if="gamepads.length">
            <i class="pi pi-check-circle" aria-hidden="true"></i>
            {{ gamepads.map((gamepad) => gamepad.name).join(", ") }}
            connected
          </template>
          <template v-else>
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            Gamepads are supported: press a button on yours to connect it.
          </template>
        </p>
      </div>
    </div>
    <div
      :class="
        hasRom
          ? 'col-12 lg:col-6 xl:col-5'
          : 'col-12 lg:col-8 lg:col-offset-2 xl:col-6 xl:col-offset-3'
      "
    >
      <div class="card mb-0">
        <h3>Homebrew Information</h3>
        <div class="flex justify-content-between mb-6">
          <div class="w-full">
            <h1 class="gametitle">{{ game.title }}</h1>
            <table class="info-table">
              <tbody>
                <tr v-if="game.platform">
                  <td class="value-title">Platform</td>
                  <td>
                    <a :href="'/search?platform=' + game.platform">
                      <Chip
                        :class="game.platform + ' tag'"
                        v-tooltip="tooltip[game.platform]"
                        >{{
                          {
                            GBA: "Game Boy Advance",
                            GB: "Game Boy",
                            GBC: "Game Boy Color",
                            NES: "NES",
                          }[game.platform]
                        }}</Chip
                      >
                    </a>
                  </td>
                </tr>
                <tr v-if="game.typetag">
                  <td class="value-title">Type</td>
                  <td>
                    <a :href="'/search?typetag=' + game.typetag">
                      <Chip :class="'typetag ' + game.typetag">{{
                        game.typetag == "demo" ? "demoscene" : game.typetag
                      }}</Chip>
                    </a>
                  </td>
                </tr>
                <tr v-if="game.tags">
                  <td class="value-title">Tags</td>
                  <td>
                    <template v-for="tag in game.tags">
                      <a :href="'/search?tags=' + encodeURIComponent(tag)">
                        <Chip
                          :class="'tag ' + tag.replace(' ', '-').toLowerCase()"
                          >{{ tag }}</Chip
                        >&nbsp;
                      </a>
                    </template>
                  </td>
                </tr>
                <tr v-if="developerList.length">
                  <td class="value-title">Developer</td>
                  <td>
                    <template
                      v-for="(dev, index) in developerList"
                      :key="dev.name"
                    >
                      <a
                        :href="
                          '/search?developer=' + encodeURIComponent(dev.name)
                        "
                        >{{ dev.name }}</a
                      >
                      <a
                        v-if="dev.link"
                        :href="dev.link"
                        target="_blank"
                        class="developer-link"
                        :aria-label="dev.name + '\'s website'"
                        ><i class="pi pi-external-link" aria-hidden="true"></i
                      ></a>
                      <template v-if="dev.role"> ({{ dev.role }})</template>
                      <template v-if="index < developerList.length - 1"
                        >,
                      </template>
                    </template>
                  </td>
                </tr>
                <tr v-if="game.license">
                  <td class="value-title">License</td>
                  <td>{{ game.license }}</td>
                </tr>
                <tr v-if="game.gameLicense">
                  <td class="value-title">Game License</td>
                  <td>{{ game.gameLicense }}</td>
                </tr>
                <tr v-if="game.assetsLicense">
                  <td class="value-title">Assets License</td>
                  <td>{{ game.assetsLicense }}</td>
                </tr>
                <tr v-if="dateString">
                  <td class="value-title">Release Date</td>
                  <td>{{ dateString }}</td>
                </tr>
                <tr
                  v-if="
                    game.devtoolinfo.musicName ||
                    game.devtoolinfo.toolsName ||
                    game.devtoolinfo.engineName ||
                    game.devtoolinfo.soundfxName
                  "
                >
                  <td class="value-title devtoolinfo">
                    Developed with<Button
                      @click="display = true"
                      icon="pi pi-question-circle"
                      class="p-button-text"
                      style="padding: 0px"
                    />
                    &nbsp;
                  </td>
                  <td class="devtoolinfo">
                    <span v-if="game.devtoolinfo.engineName">
                      {{ game.devtoolinfo.engineName }}
                      {{ game.devtoolinfo.engineVersion }} (Engine)
                    </span>
                    <div v-else>
                      <span v-if="game.devtoolinfo.musicName">
                        {{ game.devtoolinfo.musicName }}
                        {{ game.devtoolinfo.musicVersion }} (Music)
                      </span>
                      <span v-if="game.devtoolinfo.toolsName">
                        {{ game.devtoolinfo.toolsName }}
                        {{ game.devtoolinfo.toolsVersion }} (Toolchains)
                      </span>

                      <span v-if="game.devtoolinfo.soundfxName">
                        {{ game.devtoolinfo.soundfxName }}
                        {{ game.devtoolinfo.soundfxVersion }} (Sound FX)
                      </span>
                    </div>
                  </td>
                </tr>
                <tr v-if="otherFiles.length">
                  <td class="value-title other-files-title">Other files</td>
                  <td>
                    <ul class="other-files">
                      <li v-for="file in otherFiles" :key="file.url">
                        <a :href="file.url">{{ file.name }}</a>
                        <span v-if="file.description" class="file-description">
                          {{ file.description }}
                        </span>
                      </li>
                    </ul>
                  </td>
                </tr>
              </tbody>
            </table>

            <br />

            <p v-if="!hasRom" class="no-rom">
              <i class="pi pi-info-circle"></i>
              No ROM is available for this entry<template
                v-if="game.website || game.repository"
                >, check the links for more info</template
              >.
            </p>

            <a v-if="hasRom" :href="rom_endpoint"
              ><Button
                v-tooltip="downloadRomTooltip"
                label="Download ROM"
                icon="pi pi-download"
                iconPos="right"
            /></a>

            <a v-if="game.repository" :href="game.repository" target="_blank"
              >&nbsp;<Button
                class="p-button-outlined"
                label="Get Source Code"
                icon="pi pi-external-link"
                iconPos="right"
            /></a>

            <a v-if="game.website" :href="game.website" target="_blank"
              >&nbsp;<Button
                class="p-button-outlined"
                label="Website"
                icon="pi pi-external-link"
                iconPos="right"
              >
                Website
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke-width="1.5"
                  stroke="currentColor"
                  class="icon"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418"
                  />
                </svg>
                <!-- Icon from https://github.com/tailwindlabs/heroicons -->
              </Button></a
            >

            <br />
            <br />
            <span style="font-size: 0.9rem">
              <a
                :href="`${game.baserepo}/tree/master/entries/${game.slug}/game.json`"
                target="_blank"
              >
                Improve metadata for this entry </a
              ><br
            /></span>
          </div>
        </div>
      </div>
      <br />
      <div class="card mb-0 gallery-card">
        <h3 class="additional-padding">Gallery</h3>
        <Galleria
          :value="images"
          :numVisible="5"
          :showItemNavigators="true"
          :showThumbnails="false"
        >
          <template #item="slotProps">
            <img
              :src="slotProps.item.itemImageSrc"
              :alt="slotProps.item.alt"
              class="gallery-image"
            />
          </template>
          <template #thumbnail="slotProps">
            <img :src="slotProps.item.thumbnailImageSrc" style="width: 32px" />
          </template>
        </Galleria>
      </div>
    </div>
  </div>
</template>
<script>
import Dialog from "primevue/dialog";

export default {
  name: "Game",
  props: {
    msg: String,
  },
  data() {
    return {
      touchEnabled: false,
      display: false,
      controls: [
        { gb: "A", kb: "X" },
        { gb: "B", kb: "Z" },
        { gb: "Start", kb: "Enter" },
        { gb: "Select", kb: "Tab" },
        { gb: "D-pad", kb: "← ↑ → ↓" },
      ],
      controls_gba: [
        { gb: "A", kb: "X" },
        { gb: "B", kb: "Z" },
        { gb: "Start", kb: "Enter" },
        { gb: "Select", kb: "Backspace" },
        { gb: "D-pad", kb: "← ↑ → ↓" },
        { gb: "L", kb: "A" },
        { gb: "R", kb: "S" },
      ],
      tooltip: {
        GB: "The cartridge was designed to be played on the original Game Boy",
        GBC: "The game supports Game Boy Color features",
        SGB: "The game supports Super Game Boy features",
      },
    };
  },
  mounted: function () {
    this.touchEnabled = "ontouchstart" in document.documentElement;
  },
};
</script>
<style scoped>
.tag {
  text-transform: uppercase;
  font-weight: 600;
  letter-spacing: 0.1rem;
  border-radius: 3px;
  padding: 0.15rem 0.75rem;
  margin-bottom: 0.5rem;
}

.open-source {
  background-color: var(--teal-800);
  color: rgba(255, 255, 255, 0.87);
}

.typetag {
  text-transform: uppercase;
  font-weight: 600;
  letter-spacing: 0.1rem;
  border-radius: 3px;
  padding: 0.15rem 0.75rem;
  margin-bottom: 0.25rem;
}

.game {
  background-color: var(--blue-700);
  color: rgba(255, 255, 255, 0.87);
}

.demo {
  background-color: var(--green-700);
  color: rgba(255, 255, 255, 0.87);
}

.music {
  background-color: var(--purple-700);
  color: rgba(255, 255, 255, 0.87);
}

.devtoolinfo {
  padding-top: 10px;
}

td.value-title.devtoolinfo {
  white-space: nowrap;
}

.devtoolinfo p {
  line-height: 1;
}
/* Card headings: uppercase label, echoing the topbar */
.card h3 {
  font-size: 1.25rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.15rem;
  color: var(--text-color-secondary);
}
/* Gallery arrows: the theme draws them on a transparent background, which
   makes them invisible over bright screenshots (#46) */
:deep(.p-galleria .p-galleria-item-nav) {
  width: 3rem;
  height: 3rem;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
}
:deep(.p-galleria .p-galleria-item-nav:not(.p-disabled):hover) {
  background: rgba(0, 0, 0, 0.8);
  color: #ffffff;
}
:deep(.p-galleria .p-galleria-item-prev-icon),
:deep(.p-galleria .p-galleria-item-next-icon) {
  width: 1.5rem;
  height: 1.5rem;
  font-size: 1.5rem;
}
.info-table {
  width: 100%;
  border-collapse: collapse;
}
.info-table td {
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}
.info-table td.value-title {
  padding-right: 1.5rem;
  /* Never break a label mid-word when the values need the room */
  overflow-wrap: normal;
}
.info-table tr:not(:last-child) td {
  border-bottom: 1px solid var(--surface-border);
}
.value-title {
  font-weight: 600;
}

.developer-link {
  margin-left: 0.4rem;
}
.developer-link .pi {
  font-size: 0.8rem;
}

.other-files-title {
  vertical-align: top;
  white-space: nowrap;
}
.other-files {
  list-style: none;
  margin: 0;
  padding: 0;
}
.other-files li {
  overflow-wrap: anywhere;
}
.other-files li:not(:last-child) {
  margin-bottom: 0.35rem;
}
.file-description {
  margin-left: 0.4rem;
  font-size: 0.9rem;
  color: var(--text-color-secondary);
}

.gametitle {
  display: block;
  font-size: 3rem;
  margin: 0 0 1rem;
  overflow-wrap: break-word;
}

.GB {
  border-radius: 0.2rem !important;
  padding: 0.15rem 0.75rem !important;
  font-size: 1rem;
  padding: 0.5rem 3rem;
  box-shadow: 0 0 6px 0 rgba(157, 96, 212, 0.5);
  border: solid 2px transparent;
  background-image: linear-gradient(
      rgba(255, 255, 255, 0),
      rgba(255, 255, 255, 0)
    ),
    linear-gradient(101deg, #9bbc0f, #447144);
  background-origin: border-box;
  background-clip: content-box, border-box;
  box-shadow: 2px 1000px 1px var(--surface-d) inset;
}

.NES {
  border-radius: 0 !important; /* No rounded corners for a retro feel */
  padding: 0.2rem 1rem !important; /* Adjust padding for a boxier look */
  font-size: 1rem; /* Retain original font size */
  border: solid 2px red; /* Use a grey border for an NES aesthetic */
  background-image: linear-gradient(
      rgba(255, 255, 255, 0),
      rgba(255, 255, 255, 0)
    ),
    linear-gradient(90deg, black, #1c1c1c); /* Grey tones for background */
  background-origin: border-box;
  background-clip: content-box, border-box;
  box-shadow:
    0 0 4px 0 rgba(0, 0, 0, 0.5),
    /* Subtle shadow for depth */ inset 0 0 2px 0 rgba(255, 255, 255, 0.3); /* Inset effect */
  color: white; /* White text for contrast */
  text-shadow: 1px 1px 0 #000000; /* Retro pixelated text shadow */
}

.GBA {
  border-radius: 0.2rem !important;
  padding: 0.15rem 0.75rem !important;
  font-size: 1rem;
  padding: 0.5rem 3rem;
  box-shadow: 0 0 6px 0 rgba(157, 96, 212, 0.5);
  border: solid 2px transparent;
  background-image: linear-gradient(
      rgba(255, 255, 255, 0),
      rgba(255, 255, 255, 0)
    ),
    linear-gradient(101deg, #5e48ff, #1e00ff);
  background-origin: border-box;
  background-clip: content-box, border-box;
  box-shadow: 2px 1000px 1px var(--surface-d) inset;
}

.GBC {
  border-radius: 0.2rem !important;
  padding: 0.15rem 0.75rem !important;
  font-size: 1rem;
  padding: 0.5rem 3rem;
  box-shadow: 0 0 6px 0 rgba(157, 96, 212, 0.5);
  border: solid 2px transparent;
  background-image: linear-gradient(
      rgba(255, 255, 255, 0),
      rgba(255, 255, 255, 0)
    ),
    linear-gradient(101deg, #6d6b9e, #9a2257);
  background-origin: border-box;
  background-clip: content-box, border-box;
  box-shadow: 2px 1000px 1px var(--surface-d) inset;
}
.icon {
  width: 18px;
  margin-left: 0.5rem;
}

.no-rom {
  font-size: 0.9rem;
  color: var(--text-color-secondary);
}

/* Last in its card: cards leave the bottom space to their content (see
   app.vue), match the top padding */
.gamepad-note {
  margin: 1rem 0 1.5rem;
  font-size: 0.9rem;
  color: var(--text-color-secondary);
}
.gamepad-note .pi {
  margin-right: 0.35rem;
}
.gamepad-note.connected {
  color: var(--primary-color);
  font-weight: 600;
}

.emulator-card {
  padding: 0;
  /* Keep the start placeholder and the screen inside the rounded corners */
  overflow: hidden;
}

/* Phones and tablets: the emulator takes the whole screen width, with
   square corners, right under the top bar (which names the game, so the
   card has no heading) */
@media (max-width: 991px) {
  .emulator-heading {
    display: none;
  }
  /* Let long values wrap, so the info table never makes the page wider
     than the screen */
  .info-table td,
  td.value-title.devtoolinfo {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  /* The card meets the (taller, on game pages) top bar */
  .emulator-card {
    margin-top: 0;
  }
  .emulator-card,
  #touch-controls :deep(.touch-card) {
    width: 100vw;
    margin-left: calc(50% - 50vw);
    border-radius: 0;
  }
}

/* Like the emulator card: only the heading is padded, the screenshots go
   edge to edge (clipped to the card's rounded corners) */
.gallery-card {
  padding: 0;
  overflow: hidden;
}

.gallery-image {
  display: block;
  width: 100%;
  image-rendering: pixelated;
}

.additional-padding {
  padding: 1.5rem 2rem 0.1rem 2rem;
}
</style>

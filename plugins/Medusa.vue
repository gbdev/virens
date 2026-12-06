<!--
  GBA Emulator component. Fetches the game ROM Blob and fires up the WASM 
  build of the mGBA emulator.
-->
<template>
  <div style="text-align: center" v-if="loading == 1">
    <ProgressSpinner style="width: 32px; height: 32px" strokeWidth="4" />
    <Button label="Loading game ROM.." class="p-button-text" disabled />
  </div>
  <EmulatorStart v-show="loading == 0" :gameData="gameData" @start="start()" />
  <div v-show="loading == 2" :class="{ 'touch-layout': touchControls }">
    <canvas class="shadow-3 gamecanvas" ref="gamecanvas"> </canvas>
  </div>
  <!-- On touch screens, the on-screen joypad, in its own card under the
       emulator one -->
  <TouchJoypad
    :visible="touchControls"
    shoulders
    :layoutKey="loading"
    @button="touchButton"
  />
  <!-- Under the screen; on touch screens, under the joypad instead -->
  <Teleport defer to="#touch-controls-row" :disabled="!touchControls">
    <div class="emulator-controls" v-show="loading == 2">
      <Button
        @click="togglemute"
        class="mute-button"
        :icon="mute ? 'pi pi-volume-off' : 'pi pi-volume-up'"
        v-tooltip.top="mute ? 'Unmute' : 'Mute'"
        :aria-label="mute ? 'Unmute' : 'Mute'"
      />
      <Slider
        class="volume-slider"
        orientation="horizontal"
        v-model="volume"
        :step="0.0025"
        :min="0"
        :max="1"
      />
      <Button
        @click="toggleFullscreen"
        variant="outlined"
        size="small"
        class="fullscreen-button"
        v-tooltip.top="'Fullscreen'"
        aria-label="Fullscreen"
      >
        <svg
          height="24px"
          viewBox="0 0 21 21"
          width="100%"
          xmlns="http://www.w3.org/2000/svg"
        >
          <g
            fill="none"
            fill-rule="evenodd"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            transform="translate(2 2)"
          >
            <path d="m16.5 5.5v-4.978l-5.5.014" />
            <path d="m16.5.522-6 5.907" />
            <path d="m11 16.521 5.5.002-.013-5.5" />
            <path d="m16.5 16.429-6-5.907" />
            <path d="m.5 5.5v-5h5.5" />
            <path d="m6.5 6.429-6-5.907" />
            <path d="m6 16.516-5.5.007v-5.023" />
            <path d="m6.5 10.5-6 6" />
          </g>
        </svg>
      </Button>
    </div>
  </Teleport>
</template>
<script>
import mGBA from "../mgba.js";

// Keys mGBA plays with: pressing one hides the on-screen joypad
const GBA_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyX",
  "KeyZ",
  "KeyA",
  "KeyS",
  "Enter",
  "Backspace",
]);

export default {
  name: "Medusa",
  props: {
    msg: String,
    gameData: Object,
    romEndpoint: String,
  },
  setup() {
    const gamediv = ref(null);
    const gamecanvas = ref(null);
    const config = useRuntimeConfig().public;
    // Before the component is mounted, the value
    // of the ref is `null` which is the default
    // value we've specified above.
    return {
      // It is important to return the ref,
      // otherwise it won't work.
      gamediv,
      gamecanvas,
      config,
    };
  },
  data() {
    return {
      // mGBA starts quite loud, so start low (as the GB/GBC player does)
      volume: 0.1,
      muted_volume: 0.1,
      mute: false,
      started: false,
      loading: 0,
      // Show the on-screen joypad: set when the game starts on a touch
      // screen, unset by a key, set again by a touch
      touchControls: false,
    };
  },
  mounted: function () {
    //this.start();
  },
  unmounted: function () {
    this.left = true;
    window.removeEventListener("keydown", this.keyHidesJoypad);
    window.removeEventListener("touchstart", this.touchShowsJoypad);
    this.stop();
  },
  methods: {
    keyHidesJoypad: function (event) {
      if (GBA_KEYS.has(event.code)) this.touchControls = false;
    },
    touchShowsJoypad: function () {
      this.touchControls = true;
    },
    // A button of the on-screen joypad went down or up
    touchButton: function (name, down) {
      if (this.loading != 2) return;
      window.Module[(down ? "_pressKey" : "_releaseKey") + name]();
    },
    // mGBA has no way to quit: when leaving the page, stop its main loop and
    // close the audio context it made, or the game keeps running and playing
    stop: function () {
      const module = this.module;
      if (!module) return;
      this.module = null;
      if (module.pauseMainLoop) module.pauseMainLoop();
      const audioContext = module.SDL2?.audioContext;
      if (audioContext && audioContext.state != "closed") audioContext.close();
    },
    unmute: function () {
      window.Module._unmute();
    },
    start: function () {
      if (this.started == true) {
        return;
      }
      this.started = true;
      window.vm = this;
      window.Module = {
        canvas: window.vm.gamecanvas,
      };

      fetch(this.romEndpoint).then((response) => {
        let gameblob = response.blob().then((blob) => {
          // Left the page while the ROM was downloading
          if (this.left) return;
          this.loading = 1;
          const module = window.Module;
          mGBA(module).then(() => {
            this.module = module;
            // Left the page while the emulator was loading. This runs before
            // mGBA's main() starts the main loop, so stop once it has
            if (this.left) {
              setTimeout(() => this.stop());
              return;
            }
            window.Module.FS.mkdir("/hh-gba-data");
            window.Module.FS.mount(
              window.Module.FS.filesystems.IDBFS,
              {},
              "/hh-gba-data",
            );

            blob.arrayBuffer().then((data) => {
              window.Module.FS.writeFile(
                "/hh-gba-data/game.gba",
                new Uint8Array(data),
              );
              window.Module.loadFile("/hh-gba-data/game.gba");
              this.loading = 2;
              window.Module._setVolume(this.volume);
              this.touchControls = "ontouchstart" in document.documentElement;
              window.addEventListener("keydown", this.keyHidesJoypad);
              window.addEventListener("touchstart", this.touchShowsJoypad);
            });
          });
        });
      });
    },
    togglemute: function () {
      if (this.mute) {
        // Unmuting: set the volume from before muting back
        this.mute = false;
        this.volume = this.muted_volume;
      } else {
        // Muting: save the volume and set it to 0
        this.muted_volume = this.volume;
        this.volume = 0;
        this.mute = true;
      }
    },
    toggleFullscreen: function () {
      this.gamecanvas.requestFullscreen();
    },
  },
  watch: {
    // The slider and the mute button both change the volume
    volume: function (volume) {
      if (this.loading == 2) {
        window.Module._setVolume(volume);
      }
    },
  },
};
</script>
<style scoped>
.gamecanvas {
  image-rendering: pixelated;
  /* Fill the available space */
  width: 100%;
  /* GBA original resolution ratio */
  aspect-ratio: 240 / 160;
}

/* Touch layout: the screen alone in the emulator card, with no gaps (the
   canvas's text baseline), and the volume/fullscreen row under the joypad */
.touch-layout .gamecanvas {
  display: block;
}
#touch-controls-row .emulator-controls {
  padding: 1rem 0 0;
}

/* Emulator controls: mute, volume, (palette,) fullscreen on one row. Kept
   the same in the GB/GBC (Emulator), GBA (Medusa) and NES players. */
.emulator-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
  padding: 1.75rem 1.5rem 1.5rem;
}
.volume-slider {
  flex: 1;
  min-width: 5rem;
  margin: 0 0.5rem;
}
/* Mute and fullscreen: the same square, as tall as the palette input */
.mute-button,
.fullscreen-button {
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  justify-content: center;
}
/* The mute icon is a font glyph: bring it to the fullscreen icon's size */
.mute-button :deep(.p-button-icon) {
  font-size: 1.3rem;
}
</style>

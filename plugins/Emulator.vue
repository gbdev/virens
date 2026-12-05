<!--
  GB/GBC Emulator component. Fetches the game ROM Blob and fires up the WASM 
  build of the Binjgb emulator. Provides some basic UI and all the logic to 
  control the emulation from the UI.
-->
<template>
  <div :class="{ 'touch-layout': touchControls }">
    <EmulatorStart
      v-show="loading == 0"
      :gameData="gameData"
      @start="start()"
    />

    <div
      ref="gamediv"
      style="width: 100%"
      @click="start()"
      v-show="loading == 1"
    >
      <br />

      <!-- Explicit size so the canvas has the right intrinsic aspect ratio:
           fullscreen letterboxes it with object-fit: contain based on it -->
      <canvas
        class="shadow-3 gamecanvas"
        ref="gamecanvas"
        width="160"
        height="144"
      ></canvas>
    </div>

    <!-- On touch screens, the joypad gets its own card under the emulator
         one (the slot is in the game page), so it never covers the screen -->
    <Teleport to="#touch-controls">
      <div class="card mb-0 touch-card" v-show="touchControls">
        <!-- Reaches the bottom of the screen, with the joypad at its bottom -->
        <div class="joypad-area" ref="joypadArea" :style="joypadAreaStyle">
          <div id="controller" :style="{ zoom: joypadZoom }">
            <div id="controller_dpad">
              <div id="controller_left"></div>
              <div id="controller_right"></div>
              <div id="controller_up"></div>
              <div id="controller_down"></div>
            </div>
            <div id="controller_select" class="capsuleBtn">Select</div>
            <div id="controller_start" class="capsuleBtn">Start</div>
            <div id="controller_b" class="roundBtn">B</div>
            <div id="controller_a" class="roundBtn">A</div>
          </div>
        </div>
        <!-- The volume/palette/fullscreen row goes here, under the joypad
             (just below the bottom of the screen) -->
        <div id="touch-controls-row"></div>
      </div>
    </Teleport>

    <!-- Under the screen; on touch screens, under the joypad instead -->
    <Teleport defer to="#touch-controls-row" :disabled="!touchControls">
      <div class="emulator-controls" v-show="loading == 1">
        <Button
          @click="togglemute"
          class="mute-button"
          :icon="volume_btn_icon"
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
        <div v-if="gameData.platform == 'GB'" class="palette">
          <label for="palette">Palette</label>
          <InputNumber
            inputId="palette"
            v-model="pal"
            mode="decimal"
            :min="0"
            :max="83"
            showButtons
            buttonLayout="horizontal"
            decrementButtonClass="p-button-secondary"
            incrementButtonClass="p-button-secondary"
            incrementButtonIcon="pi pi-plus"
            decrementButtonIcon="pi pi-minus"
            @click="setPal(pal)"
            size="large"
          />
        </div>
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
    <br />
  </div>
</template>

<script>
import Binjgb from "../binjgb.js";

let emulator = null;
const binjgbPromise = Binjgb();

const $ = document.querySelector.bind(document);

const RESULT_OK = 0;
const RESULT_ERROR = 1;
const SCREEN_WIDTH = 160;
const SCREEN_HEIGHT = 144;
const SGB_SCREEN_WIDTH = 256;
const SGB_SCREEN_HEIGHT = 224;
const SGB_SCREEN_LEFT = (SGB_SCREEN_WIDTH - SCREEN_WIDTH) >> 1;
const SGB_SCREEN_RIGHT = (SGB_SCREEN_WIDTH + SCREEN_WIDTH) >> 1;
const SGB_SCREEN_TOP = (SGB_SCREEN_HEIGHT - SCREEN_HEIGHT) >> 1;
const SGB_SCREEN_BOTTOM = (SGB_SCREEN_HEIGHT + SCREEN_HEIGHT) >> 1;
const AUDIO_FRAMES = 4096;
const AUDIO_LATENCY_SEC = 0.1;
const MAX_UPDATE_SEC = 5 / 60;
const CPU_TICKS_PER_SECOND = 4194304;
const EVENT_NEW_FRAME = 1;
const EVENT_AUDIO_BUFFER_FULL = 2;
const EVENT_UNTIL_TICKS = 4;
const REWIND_FRAMES_PER_BASE_STATE = 45;
const REWIND_BUFFER_CAPACITY = 4 * 1024 * 1024;
const REWIND_FACTOR = 1.5;
const REWIND_UPDATE_MS = 16;
const BUILTIN_PALETTES = 83; // See builtin-palettes.def.
const GAMEPAD_POLLING_INTERVAL = 1000 / 60 / 4; // When activated, poll for gamepad input about ~4 times per gameboy frame (~240 times second)
const GAMEPAD_KEYMAP_STANDARD_STR = "standard"; // Try to use "standard" HTML5 mapping config if available

const OSGP_DEADZONE = 0.1;
// Height of the on-screen joypad (#controller) and the room left under it
const JOYPAD_HEIGHT = 184;
const JOYPAD_MARGIN = 12;

export default {
  name: "Emulator",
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
      tooltip: {
        GB: "The cartridge was designed to be played on the original Game Boy",
        GBC: "The game supports Game Boy Color features",
        SGB: "The game supports Super Game Boy features",
      },
      loading: 0,
      gamerom: null,
      fps: 60,
      ticks: 0,
      height: 432,
      width: 480,
      loaded: false,
      loadedFile: null,
      paused: false,
      extRamUpdated: false,
      canvas: {
        show: false,
        useSgbBorder: false,
        scale: 3,
      },
      rewind: {
        minTicks: 0,
        maxTicks: 0,
      },
      files: {
        show: true,
        selected: 0,
        list: [],
      },
      volume: 0.25,
      muted_volume: 0.25,
      pal: 0,
      rom_endpoint: null,
      game: null,
      mute: false,
      volume_btn_icon: "pi pi-volume-up",
      // Show the on-screen joypad (touch screen in use, set by the emulator)
      touchControls: false,
      // Height that takes the joypad down to the bottom of the screen, and
      // its scale when the screen is too short for it
      joypadAreaHeight: 0,
      joypadZoom: 1,
    };
  },
  computed: {
    // The joypad reaches the bottom of the screen, so game and joypad fill
    // it exactly and the rest of the page is below
    joypadAreaStyle() {
      if (!this.joypadAreaHeight) return {};
      return { minHeight: `${this.joypadAreaHeight}px` };
    },
  },
  watch: {
    touchControls(on) {
      if (on) {
        this.fitTouchCard();
        window.addEventListener("resize", this.fitTouchCard);
      } else {
        window.removeEventListener("resize", this.fitTouchCard);
      }
    },
    // The game screen showing up moves the joypad down
    loading() {
      this.fitTouchCard();
    },
    // Whenever the palette gets changed from the UI, set it in the emulator
    pal(oldvalue, newPal) {
      this.setPal(newPal);
    },
  },
  unmounted: function () {
    Emulator.stop();
    window.removeEventListener("resize", this.fitTouchCard);
  },
  mounted: function () {
    //this.start()
  },
  methods: {
    // Size the joypad area so the joypad ends at the bottom of the screen
    // (window height, which follows the mobile browser bars showing/hiding),
    // once the layout above it is final
    fitTouchCard: function () {
      this.$nextTick(() =>
        requestAnimationFrame(() => {
          const area = this.$refs.joypadArea;
          if (!this.touchControls || !area) return;
          const top = area.getBoundingClientRect().top + window.scrollY;
          const room = window.innerHeight - top;
          this.joypadAreaHeight = Math.max(0, room);
          // Shrink the joypad (down to 3/4) if it doesn't fit under the game
          this.joypadZoom = Math.max(
            0.75,
            Math.min(1, (room - JOYPAD_MARGIN) / JOYPAD_HEIGHT),
          );
        }),
      );
    },
    start: function () {
      if (this.loading == 0) {
        // Expose the context to the non-vue emulator code below so it can access the canvas and the emulator settings.
        window.vm = this;

        // Download the ROM from the found endpoint
        fetch(this.romEndpoint).then((response) => {
          let gameblob = response.blob().then((blob) => {
            // Get the Blob
            this.gamerom = blob;
            this.loading = 1;
            // Lesssssgooooooo
            this.playROM();
            // Let's check if there are some query param we should honor
            if (this.$route.query.palette) {
              // Set the desired palette
              let queryvalue = parseInt(this.$route.query.palette);
              if (queryvalue < 0) {
                queryvalue = 0;
              } else if (queryvalue > 85) {
                queryvalue = 85;
              }
              this.pal = queryvalue;
              this.setPal(queryvalue);
            }
          });
        });
      }
    },
    togglemute: function () {
      if (this.mute) {
        // If unmuting, set the old volume back
        this.mute = false;
        this.volume = this.muted_volume;
        this.volume_btn_icon = "pi pi-volume-up";
      } else {
        // If muting, set the volume to 0 and save the volume value
        this.muted_volume = this.volume;
        this.volume = 0;
        this.mute = true;
        this.volume_btn_icon = "pi pi-volume-off";
      }
    },
    playROM: function () {
      this.playFile(this.gamerom);
    },

    toggleFullscreen: function () {
      this.gamecanvas.requestFullscreen();
    },
    palDown: function () {
      if (this.pal > 0) {
        this.pal = this.pal - 1;
      }
      this.setPal(this.pal);
    },
    palUp: function () {
      if (this.pal < 100) {
        this.pal = this.pal + 1;
      }
      this.setPal(this.pal);
    },
    readFile: function (file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = (event) => reject(event.error);
        reader.onloadend = (event) => resolve(event.target.result);
        reader.readAsArrayBuffer(file);
      });
    },
    setPal: function () {
      let pal = this.pal;
      if (pal < 0) {
        pal = BUILTIN_PALETTES - 1;
      }
      if (pal >= BUILTIN_PALETTES) {
        pal = 0;
      }
      if (emulator) {
        emulator.setBuiltinPalette(this.pal);
      }
    },
    updateTicks: function () {
      this.ticks = emulator.ticks;
    },
    togglePause: function () {
      if (!this.loaded) return;
      this.paused = !this.paused;
    },
    rewindTo: function (event) {
      if (!emulator) return;
      emulator.rewindToTicks(+event.target.value);
      this.updateTicks();
    },
    selectFile: function (index) {
      this.files.selected = index;
    },
    playFile: async function (file) {
      if (process.client) {
        const [romBuffer, extRamBuffer] = await Promise.all([
          this.readFile(file),
          file.extRam ? readFile(file.extRam) : Promise.resolve(null),
        ]);
        this.paused = false;
        this.loaded = true;
        this.canvas.show = true;
        this.files.show = false;
        this.loadedFile = file;
        Emulator.start(await binjgbPromise, romBuffer, extRamBuffer);
        emulator.setBuiltinPalette(this.pal);
      }
    },
    deleteFile: async function (file) {
      const db = await dbPromise;
      const tx = db.transaction("games", "readwrite");
      const cursor = await tx.objectStore("games").openCursor(file.sha1);
      if (!cursor) return;
      cursor.delete();
      await tx.complete;
      const index = this.files.list.findIndex((x) => x.sha1 === file.sha1);
      if (index < 0) return;
      this.files.list.splice(index, 1);
      if (this.loadedFile && this.loadedFile.sha1 === file.sha1) {
        this.loaded = false;
        this.loadedFile = null;
        this.paused = true;
        this.canvas.show = false;
        Emulator.stop();
      }
    },
    uploadClicked: function () {
      $("#upload").click();
    },
    uploadFile: async function (event) {
      const file = event.target.files[0];
      const [db, buffer] = await Promise.all([dbPromise, readFile(file)]);
      const sha1 = SHA1Digest(buffer);
      const name = file.name;
      const rom = new Blob([buffer]);
      const data = { sha1, name, rom, modified: new Date() };
      const tx = db.transaction("games", "readwrite");
      tx.objectStore("games").add(data);
      await tx.complete;
      this.files.list.push(data);
    },
    updateExtRam: async function () {
      if (!emulator) return;
      const extRamBlob = new Blob([emulator.getExtRam()]);
      const imageDataURL = $("canvas").toDataURL();
      const db = await dbPromise;
      const tx = db.transaction("games", "readwrite");
      const cursor = await tx
        .objectStore("games")
        .openCursor(this.loadedFile.sha1);
      if (!cursor) return;
      Object.assign(this.loadedFile, cursor.value);
      this.loadedFile.extRam = extRamBlob;
      this.loadedFile.image = imageDataURL;
      this.loadedFile.modified = new Date();
      cursor.update(this.loadedFile);
      return tx.complete;
    },
    toggleOpenDialog: function () {
      this.files.show = !this.files.show;
      if (this.files.show) {
        this.paused = true;
      }
    },
    readFiles: async function () {
      this.files.list.length = 0;
      const db = await dbPromise;
      const tx = db.transaction("games");
      tx.objectStore("games").iterateCursor((cursor) => {
        if (!cursor) return;
        this.files.list.push(cursor.value);
        cursor.continue();
      });
      return tx.complete;
    },
    prettySize: function (size) {
      if (size >= 1024 * 1024) {
        return `${(size / (1024 * 1024)).toFixed(1)}Mib`;
      } else if (size >= 1024) {
        return `${(size / 1024).toFixed(1)}Kib`;
      } else {
        return `${size}b`;
      }
    },
    prettyDate: function (date) {
      const options = {
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
      };
      return date.toLocaleDateString(undefined, options);
    },
  },
};

/*
Emulator code, adapted from
https://github.com/binji/binjgb/blob/main/docs/demo.js and
https://github.com/binji/binjgb/blob/main/docs/simple.js
*/

function makeWasmBuffer(module, ptr, size) {
  return new Uint8Array(module.HEAP8.buffer, ptr, size);
}
class Audio {
  constructor(module, e) {
    this.module = module;
    this.buffer = makeWasmBuffer(
      this.module,
      this.module._get_audio_buffer_ptr(e),
      this.module._get_audio_buffer_capacity(e),
    );
    this.startSec = 0;
    this.resume();
  }
  get sampleRate() {
    return Audio.ctx.sampleRate;
  }
  pushBuffer() {
    const nowSec = Audio.ctx.currentTime;
    const nowPlusLatency = nowSec + AUDIO_LATENCY_SEC;
    const volume = window.vm.volume;
    this.startSec = this.startSec || nowPlusLatency;
    if (this.startSec >= nowSec) {
      const buffer = Audio.ctx.createBuffer(2, AUDIO_FRAMES, this.sampleRate);
      const channel0 = buffer.getChannelData(0);
      const channel1 = buffer.getChannelData(1);
      for (let i = 0; i < AUDIO_FRAMES; i++) {
        channel0[i] = (this.buffer[2 * i] * volume) / 255;
        channel1[i] = (this.buffer[2 * i + 1] * volume) / 255;
      }
      const bufferSource = Audio.ctx.createBufferSource();
      bufferSource.buffer = buffer;
      bufferSource.connect(Audio.ctx.destination);
      bufferSource.start(this.startSec);
      const bufferSec = AUDIO_FRAMES / this.sampleRate;
      this.startSec += bufferSec;
    } else {
      console.log(
        "Resetting audio (" +
          this.startSec.toFixed(2) +
          " < " +
          nowSec.toFixed(2) +
          ")",
      );
      this.startSec = nowPlusLatency;
    }
  }
  pause() {
    Audio.ctx.suspend();
  }
  resume() {
    Audio.ctx.resume();
  }
}

Audio.ctx = new AudioContext();

class Video {
  constructor(module, e, el) {
    this.module = module;
    try {
      this.renderer = new WebGLRenderer(el);
    } catch (error) {
      console.log(`Error creating WebGLRenderer: ${error}`);
      this.renderer = new Canvas2DRenderer(el);
    }
    this.buffer = makeWasmBuffer(
      this.module,
      this.module._get_frame_buffer_ptr(e),
      this.module._get_frame_buffer_size(e),
    );
    this.sgbBuffer = makeWasmBuffer(
      this.module,
      this.module._get_sgb_frame_buffer_ptr(e),
      this.module._get_sgb_frame_buffer_size(e),
    );
  }
  uploadTexture() {
    this.renderer.uploadTextures(this.buffer, this.sgbBuffer);
  }
  renderTexture() {
    this.renderer.renderTextures();
  }
}
class Canvas2DRenderer {
  constructor(el) {
    this.ctx = el.getContext("2d");
    this.imageData = this.ctx.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);
    this.sgbImageData = this.ctx.createImageData(
      SGB_SCREEN_WIDTH,
      SGB_SCREEN_HEIGHT,
    );
    this.overlayCanvas = document.createElement("canvas");
    this.overlayCanvas.width = SGB_SCREEN_WIDTH;
    this.overlayCanvas.height = SGB_SCREEN_HEIGHT;
    this.overlayCtx = this.overlayCanvas.getContext("2d");
  }
  uploadTextures(buffer, sgbBuffer) {
    this.imageData.data.set(buffer);
    this.sgbImageData.data.set(sgbBuffer);
  }
  renderTextures() {
    if (window.vm.canvas.useSgbBorder) {
      this.ctx.putImageData(this.imageData, SGB_SCREEN_LEFT, SGB_SCREEN_TOP);
      this.overlayCtx.putImageData(this.sgbImageData, 0, 0);
      this.ctx.drawImage(this.overlayCanvas, 0, 0);
    } else {
      this.ctx.putImageData(this.imageData, 0, 0);
    }
  }
}
class Gamepad {
  constructor(module, e) {
    this.module = module;
    this.e = e;
  }
  // Load a key map for gamepad-to-gameboy buttons
  bindKeys(strMapping) {
    this.GAMEPAD_KEYMAP_STANDARD = [
      {
        gb_key: "b",
        gp_button: 0,
        type: "button",
        gp_bind: this.module._set_joyp_B.bind(null, this.e),
      },
      {
        gb_key: "a",
        gp_button: 1,
        type: "button",
        gp_bind: this.module._set_joyp_A.bind(null, this.e),
      },
      {
        gb_key: "select",
        gp_button: 8,
        type: "button",
        gp_bind: this.module._set_joyp_select.bind(null, this.e),
      },
      {
        gb_key: "start",
        gp_button: 9,
        type: "button",
        gp_bind: this.module._set_joyp_start.bind(null, this.e),
      },
      {
        gb_key: "up",
        gp_button: 12,
        type: "button",
        gp_bind: this.module._set_joyp_up.bind(null, this.e),
      },
      {
        gb_key: "down",
        gp_button: 13,
        type: "button",
        gp_bind: this.module._set_joyp_down.bind(null, this.e),
      },
      {
        gb_key: "left",
        gp_button: 14,
        type: "button",
        gp_bind: this.module._set_joyp_left.bind(null, this.e),
      },
      {
        gb_key: "right",
        gp_button: 15,
        type: "button",
        gp_bind: this.module._set_joyp_right.bind(null, this.e),
      },
    ];
    this.GAMEPAD_KEYMAP_DEFAULT = [
      {
        gb_key: "a",
        gp_button: 0,
        type: "button",
        gp_bind: this.module._set_joyp_A.bind(null, this.e),
      },
      {
        gb_key: "b",
        gp_button: 1,
        type: "button",
        gp_bind: this.module._set_joyp_B.bind(null, this.e),
      },
      {
        gb_key: "select",
        gp_button: 2,
        type: "button",
        gp_bind: this.module._set_joyp_select.bind(null, this.e),
      },
      {
        gb_key: "start",
        gp_button: 3,
        type: "button",
        gp_bind: this.module._set_joyp_start.bind(null, this.e),
      },
      {
        gb_key: "up",
        gp_button: 2,
        type: "axis",
        gp_bind: this.module._set_joyp_up.bind(null, this.e),
      },
      {
        gb_key: "down",
        gp_button: 3,
        type: "axis",
        gp_bind: this.module._set_joyp_down.bind(null, this.e),
      },
      {
        gb_key: "left",
        gp_button: 0,
        type: "axis",
        gp_bind: this.module._set_joyp_left.bind(null, this.e),
      },
      {
        gb_key: "right",
        gp_button: 1,
        type: "axis",
        gp_bind: this.module._set_joyp_right.bind(null, this.e),
      },
    ];
    // Try to use the w3c "standard" gamepad mapping if available
    // (Chrome/V8 seems to do that better than Firefox)
    //
    // Otherwise use a default mapping that assigns
    // A/B/Select/Start to the first four buttons,
    // and U/D/L/R to the first two axes.
    if (strMapping === GAMEPAD_KEYMAP_STANDARD_STR) {
      this.gp.keybinds = this.GAMEPAD_KEYMAP_STANDARD;
    } else {
      this.gp.keybinds = this.GAMEPAD_KEYMAP_DEFAULT;
    }
  }
  cacheValues(gamepad) {
    // Read Buttons
    for (let k = 0; k < gamepad.buttons.length; k++) {
      // .value is for analog, .pressed is for boolean buttons
      this.gp.buttons.cur[k] =
        gamepad.buttons[k].value > 0 || gamepad.buttons[k].pressed == true;
      // Update state changed if not on first input pass
      if (this.gp.buttons.last !== undefined) {
        this.gp.buttons.changed[k] =
          this.gp.buttons.cur[k] != this.gp.buttons.last[k];
      }
    }
    // Read Axes
    for (let k = 0; k < gamepad.axes.length; k++) {
      // Decode each dpad axis into two buttons, one for each direction
      this.gp.axes.cur[k * 2] = gamepad.axes[k] < 0;
      this.gp.axes.cur[k * 2 + 1] = gamepad.axes[k] > 0;
      // Update state changed if not on first input pass
      if (this.gp.axes.last !== undefined) {
        this.gp.axes.changed[k * 2] =
          this.gp.axes.cur[k * 2] != this.gp.axes.last[k * 2];
        this.gp.axes.changed[k * 2 + 1] =
          this.gp.axes.cur[k * 2 + 1] != this.gp.axes.last[k * 2 + 1];
      }
    }
    // Save current state for comparison on next input
    this.gp.axes.last = this.gp.axes.cur.slice(0);
    this.gp.buttons.last = this.gp.buttons.cur.slice(0);
  }
  handleButton(keyBind) {
    let buttonCache;
    // Select button / axis cache based on key bind type
    if (keyBind.type === "button") {
      buttonCache = this.gp.buttons;
    } else if (keyBind.type === "axis") {
      buttonCache = this.gp.axes;
    }
    // Make sure the button exists in the cache array
    if (keyBind.gp_button < buttonCache.changed.length) {
      // Send the button state if it's changed
      if (buttonCache.changed[keyBind.gp_button]) {
        if (buttonCache.cur[keyBind.gp_button]) {
          // Gamepad Button Down
          keyBind.gp_bind(true);
        } else {
          // Gamepad Button Up
          keyBind.gp_bind(false);
        }
      }
    }
  }
  getCurrent() {
    // Chrome requires retrieving a new gamepad object
    // every time button state is queried (the existing object
    // will have stale button state). Just do that for all browsers
    let gamepad = navigator.getGamepads()[this.gp.apiID];
    if (gamepad) {
      if (gamepad.connected) {
        return gamepad;
      }
    }
    return undefined;
  }
  update() {
    let gamepad = this.getCurrent();
    if (gamepad !== undefined) {
      // Cache gamepad input values
      this.cacheValues(gamepad);
      // Loop through buttons and send changes if needed
      for (let i = 0; i < this.gp.keybinds.length; i++) {
        this.handleButton(this.gp.keybinds[i]);
      }
    } else {
      // Gamepad is no longer present, disconnect
      this.releaseGamepad();
    }
  }
  startGamepad(gamepad) {
    // Make sure it has enough buttons and axes
    if (
      gamepad.mapping === GAMEPAD_KEYMAP_STANDARD_STR ||
      (gamepad.axes.length >= 2 && gamepad.buttons.length >= 4)
    ) {
      // Save API index for polling (required by Chrome/V8)
      this.gp.apiID = gamepad.index;
      // Assign gameboy keys to the gamepad
      this.bindKeys(gamepad.mapping);
      // Start polling the gamepad for input
      this.gp.timerID = setInterval(
        () => this.update(),
        GAMEPAD_POLLING_INTERVAL,
      );
    }
  }
  releaseGamepad() {
    // Stop polling the gamepad for input
    if (this.gp.timerID !== undefined) {
      clearInterval(this.gp.timerID);
    }
    // Clear previous button history and controller info
    this.gp.axes.last = undefined;
    this.gp.buttons.last = undefined;
    this.gp.keybinds = undefined;
    this.gp.apiID = undefined;
  }
  // If a gamepad was already connected on this page
  // and released, it won't fire another connect event.
  // So try to find any that might be present
  checkAlreadyConnected() {
    let gamepads = navigator.getGamepads();
    // If any gamepads are already attached to the page,
    // use the first one that is connected
    for (let idx = 0; idx < gamepads.length; idx++) {
      if (gamepads[idx] !== undefined && gamepads[idx] !== null) {
        if (gamepads[idx].connected === true) {
          this.startGamepad(gamepads[idx]);
        }
      }
    }
  }
  // Event handler for when a gamepad is connected
  eventConnected(event) {
    this.startGamepad(navigator.getGamepads()[event.gamepad.index]);
  }
  // Event handler for when a gamepad is disconnected
  eventDisconnected(event) {
    this.releaseGamepad();
  }
  // Register event connection handlers for gamepads
  init() {
    // gamepad related vars
    this.gp = {
      apiID: undefined,
      timerID: undefined,
      keybinds: undefined,
      axes: { last: undefined, cur: [], changed: [] },
      buttons: { last: undefined, cur: [], changed: [] },
    };
    // Check for previously attached gamepads that might
    // not emit a gamepadconnected() event
    this.checkAlreadyConnected();
    this.boundGamepadConnected = this.eventConnected.bind(this);
    this.boundGamepadDisconnected = this.eventDisconnected.bind(this);
    // When a gamepad connects, start polling it for input
    window.addEventListener("gamepadconnected", this.boundGamepadConnected);
    // When a gamepad disconnects, shut down polling for input
    window.addEventListener(
      "gamepaddisconnected",
      this.boundGamepadDisconnected,
    );
  }
  // Release event connection handlers and settings
  shutdown() {
    this.releaseGamepad();
    window.removeEventListener("gamepadconnected", this.boundGamepadConnected);
    window.removeEventListener(
      "gamepaddisconnected",
      this.boundGamepadDisconnected,
    );
  }
}
class Emulator {
  static start(module, romBuffer, extRamBuffer) {
    Emulator.stop();
    emulator = new Emulator(module, romBuffer, extRamBuffer);
    emulator.run();
  }
  static stop() {
    if (emulator) {
      emulator.destroy();
      emulator = null;
    }
  }
  constructor(module, romBuffer, extRamBuffer) {
    this.module = module;
    this.romDataPtr = this.module._malloc(romBuffer.byteLength);
    makeWasmBuffer(this.module, this.romDataPtr, romBuffer.byteLength).set(
      new Uint8Array(romBuffer),
    );
    this.e = this.module._emulator_new_simple(
      this.romDataPtr,
      romBuffer.byteLength,
      Audio.ctx.sampleRate,
      AUDIO_FRAMES,
    );
    if (this.e == 0) {
      throw new Error("Invalid ROM.");
    }
    this.gamepad = new Gamepad(module, this.e);
    this.audio = new Audio(module, this.e);
    this.video = new Video(module, this.e, window.vm.gamecanvas);
    this.rewind = new Rewind(module, this.e);
    this.rewindIntervalId = 0;
    this.lastRafSec = 0;
    this.leftoverTicks = 0;
    this.fps = 60;
    if (extRamBuffer) {
      this.loadExtRam(extRamBuffer);
    }
    this.bindKeys();

    this.bindTouch();

    this.touchEnabled = "ontouchstart" in document.documentElement;
    this.updateOnscreenGamepad();

    this.gamepad.init();
  }
  destroy() {
    this.unbindKeys();
    this.gamepad.shutdown();
    this.cancelAnimationFrame();
    clearInterval(this.rewindIntervalId);
    this.rewind.destroy();
    this.module._emulator_delete(this.e);
    this.module._free(this.romDataPtr);
  }
  withNewFileData(cb) {
    const fileDataPtr = this.module._ext_ram_file_data_new(this.e);
    const buffer = makeWasmBuffer(
      this.module,
      this.module._get_file_data_ptr(fileDataPtr),
      this.module._get_file_data_size(fileDataPtr),
    );
    const result = cb(fileDataPtr, buffer);
    this.module._file_data_delete(fileDataPtr);
    return result;
  }
  loadExtRam(extRamBuffer) {
    this.withNewFileData((fileDataPtr, buffer) => {
      if (buffer.byteLength === extRamBuffer.byteLength) {
        buffer.set(new Uint8Array(extRamBuffer));
        this.module._emulator_read_ext_ram(this.e, fileDataPtr);
      }
    });
  }
  getExtRam() {
    return this.withNewFileData((fileDataPtr, buffer) => {
      this.module._emulator_write_ext_ram(this.e, fileDataPtr);
      return new Uint8Array(buffer);
    });
  }
  get isPaused() {
    return this.rafCancelToken === null;
  }
  pause() {
    if (!this.isPaused) {
      this.cancelAnimationFrame();
      this.audio.pause();
      this.beginRewind();
    }
  }
  resume() {
    if (this.isPaused) {
      this.endRewind();
      this.requestAnimationFrame();
      this.audio.resume();
    }
  }
  setBuiltinPalette(pal) {
    this.module._emulator_set_builtin_palette(this.e, pal);
  }
  get isRewinding() {
    return this.rewind.isRewinding;
  }
  beginRewind() {
    this.rewind.beginRewind();
  }
  rewindToTicks(ticks) {
    if (this.rewind.rewindToTicks(ticks)) {
      this.runUntil(ticks);
      this.video.renderTexture();
    }
  }
  endRewind() {
    this.rewind.endRewind();
    this.lastRafSec = 0;
    this.leftoverTicks = 0;
    this.audio.startSec = 0;
  }
  set autoRewind(enabled) {
    if (enabled) {
      this.rewindIntervalId = setInterval(() => {
        const oldest = this.rewind.oldestTicks;
        const start = this.ticks;
        const delta =
          ((REWIND_FACTOR * REWIND_UPDATE_MS) / 1000) * CPU_TICKS_PER_SECOND;
        const rewindTo = Math.max(oldest, start - delta);
        this.rewindToTicks(rewindTo);
        window.vm.ticks = emulator.ticks;
      }, REWIND_UPDATE_MS);
    } else {
      clearInterval(this.rewindIntervalId);
      this.rewindIntervalId = 0;
    }
  }
  requestAnimationFrame() {
    this.rafCancelToken = requestAnimationFrame(this.rafCallback.bind(this));
  }
  cancelAnimationFrame() {
    cancelAnimationFrame(this.rafCancelToken);
    this.rafCancelToken = null;
  }
  run() {
    this.requestAnimationFrame();
  }
  get ticks() {
    return this.module._emulator_get_ticks_f64(this.e);
  }
  runUntil(ticks) {
    while (true) {
      const event = this.module._emulator_run_until_f64(this.e, ticks);
      if (event & EVENT_NEW_FRAME) {
        this.rewind.pushBuffer();
        this.video.uploadTexture();
      }
      if (event & EVENT_AUDIO_BUFFER_FULL && !this.isRewinding) {
        this.audio.pushBuffer();
      }
      if (event & EVENT_UNTIL_TICKS) {
        break;
      }
    }
    if (this.module._emulator_was_ext_ram_updated(this.e)) {
      window.vm.extRamUpdated = true;
    }
  }

  rafCallback(startMs) {
    this.requestAnimationFrame();
    let deltaSec = 0;
    if (!this.isRewinding) {
      const startSec = startMs / 1000;
      deltaSec = Math.max(startSec - (this.lastRafSec || startSec), 0);
      const startTicks = this.ticks;
      const deltaTicks =
        Math.min(deltaSec, MAX_UPDATE_SEC) * CPU_TICKS_PER_SECOND;
      const runUntilTicks = startTicks + deltaTicks - this.leftoverTicks;
      this.runUntil(runUntilTicks);
      this.leftoverTicks = (this.ticks - runUntilTicks) | 0;
      this.lastRafSec = startSec;
    }
    const lerp = (from, to, alpha) => alpha * from + (1 - alpha) * to;
    this.fps = lerp(this.fps, Math.min(1 / deltaSec, 10000), 0.3);
    this.video.renderTexture();
  }

  updateOnscreenGamepad() {
    window.vm.touchControls = this.touchEnabled;
  }

  bindTouch() {
    const controllerEl = $("#controller");
    const dpadEl = $("#controller_dpad");
    const selectEl = $("#controller_select");
    const startEl = $("#controller_start");
    const bEl = $("#controller_b");
    const aEl = $("#controller_a");

    this.touchFuncs = {
      controller_b: this.setJoypB.bind(this),
      controller_a: this.setJoypA.bind(this),
      controller_start: this.setJoypStart.bind(this),
      controller_select: this.setJoypSelect.bind(this),
    };

    this.boundButtonTouchStart = this.buttonTouchStart.bind(this);
    this.boundButtonTouchEnd = this.buttonTouchEnd.bind(this);

    selectEl.addEventListener("touchstart", this.boundButtonTouchStart);
    selectEl.addEventListener("touchend", this.boundButtonTouchEnd);
    startEl.addEventListener("touchstart", this.boundButtonTouchStart);
    startEl.addEventListener("touchend", this.boundButtonTouchEnd);
    bEl.addEventListener("touchstart", this.boundButtonTouchStart);
    bEl.addEventListener("touchend", this.boundButtonTouchEnd);
    aEl.addEventListener("touchstart", this.boundButtonTouchStart);
    aEl.addEventListener("touchend", this.boundButtonTouchEnd);

    this.boundDpadTouchStartMove = this.dpadTouchStartMove.bind(this);
    this.boundDpadTouchEnd = this.dpadTouchEnd.bind(this);
    dpadEl.addEventListener("touchstart", this.boundDpadTouchStartMove);
    dpadEl.addEventListener("touchmove", this.boundDpadTouchStartMove);
    dpadEl.addEventListener("touchend", this.boundDpadTouchEnd);

    this.boundTouchRestore = this.touchRestore.bind(this);
    window.addEventListener("touchstart", this.boundTouchRestore);
  }

  unbindTouch() {
    selectEl.removeEventListener("touchstart", this.boundButtonTouchStart);
    selectEl.removeEventListener("touchend", this.boundButtonTouchEnd);
    startEl.removeEventListener("touchstart", this.boundButtonTouchStart);
    startEl.removeEventListener("touchend", this.boundButtonTouchEnd);
    bEl.removeEventListener("touchstart", this.boundButtonTouchStart);
    bEl.removeEventListener("touchend", this.boundButtonTouchEnd);
    aEl.removeEventListener("touchstart", this.boundButtonTouchStart);
    aEl.removeEventListener("touchend", this.boundButtonTouchEnd);

    dpadEl.removeEventListener("touchstart", this.boundDpadTouchStartMove);
    dpadEl.removeEventListener("touchmove", this.boundDpadTouchStartMove);
    dpadEl.removeEventListener("touchend", this.boundDpadTouchEnd);

    window.removeEventListener("touchstart", this.boundTouchRestore);
  }

  buttonTouchStart(event) {
    if (event.currentTarget.id in this.touchFuncs) {
      this.touchFuncs[event.currentTarget.id](true);
      event.currentTarget.classList.add("btnPressed");
      event.preventDefault();
    }
  }

  buttonTouchEnd(event) {
    if (event.currentTarget.id in this.touchFuncs) {
      this.touchFuncs[event.currentTarget.id](false);
      event.currentTarget.classList.remove("btnPressed");
      event.preventDefault();
    }
  }

  dpadTouchStartMove(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x =
      (2 * (event.targetTouches[0].clientX - rect.left)) / rect.width - 1;
    const y =
      (2 * (event.targetTouches[0].clientY - rect.top)) / rect.height - 1;

    if (Math.abs(x) > OSGP_DEADZONE) {
      if (y > x && y < -x) {
        this.setJoypLeft(true);
        this.setJoypRight(false);
      } else if (y < x && y > -x) {
        this.setJoypLeft(false);
        this.setJoypRight(true);
      }
    } else {
      this.setJoypLeft(false);
      this.setJoypRight(false);
    }

    if (Math.abs(y) > OSGP_DEADZONE) {
      if (x > y && x < -y) {
        this.setJoypUp(true);
        this.setJoypDown(false);
      } else if (x < y && x > -y) {
        this.setJoypUp(false);
        this.setJoypDown(true);
      }
    } else {
      this.setJoypUp(false);
      this.setJoypDown(false);
    }
    event.preventDefault();
  }

  dpadTouchEnd(event) {
    this.setJoypLeft(false);
    this.setJoypRight(false);
    this.setJoypUp(false);
    this.setJoypDown(false);
    event.preventDefault();
  }

  touchRestore() {
    this.touchEnabled = true;
    this.updateOnscreenGamepad();
  }

  bindKeys() {
    this.keyFuncs = {
      ArrowDown: this.module._set_joyp_down.bind(null, this.e),
      ArrowLeft: this.module._set_joyp_left.bind(null, this.e),
      ArrowRight: this.module._set_joyp_right.bind(null, this.e),
      ArrowUp: this.module._set_joyp_up.bind(null, this.e),
      KeyZ: this.module._set_joyp_B.bind(null, this.e),
      KeyX: this.module._set_joyp_A.bind(null, this.e),
      Enter: this.module._set_joyp_start.bind(null, this.e),
      Tab: this.module._set_joyp_select.bind(null, this.e),
      Backspace: this.keyRewind.bind(this),
      Space: this.keyPause.bind(this),
    };
    this.boundKeyDown = this.keyDown.bind(this);
    this.boundKeyUp = this.keyUp.bind(this);
    window.addEventListener("keydown", this.boundKeyDown);
    window.addEventListener("keyup", this.boundKeyUp);
  }
  unbindKeys() {
    window.removeEventListener("keydown", this.boundKeyDown);
    window.removeEventListener("keyup", this.boundKeyUp);
  }
  keyDown(event) {
    if (event.code in this.keyFuncs) {
      if (this.touchEnabled) {
        this.touchEnabled = false;
        this.updateOnscreenGamepad();
      }
      this.keyFuncs[event.code](true);
      event.preventDefault();
    }
  }
  keyUp(event) {
    if (event.code in this.keyFuncs) {
      this.keyFuncs[event.code](false);
      event.preventDefault();
    }
  }
  keyRewind(isKeyDown) {
    if (this.isRewinding !== isKeyDown) {
      if (isKeyDown) {
        window.vm.paused = true;
        this.autoRewind = true;
      } else {
        this.autoRewind = false;
        window.vm.paused = false;
      }
    }
  }
  keyPause(isKeyDown) {
    if (isKeyDown) window.vm.togglePause();
  }

  setJoypDown(set) {
    this.module._set_joyp_down(this.e, set);
  }
  setJoypUp(set) {
    this.module._set_joyp_up(this.e, set);
  }
  setJoypLeft(set) {
    this.module._set_joyp_left(this.e, set);
  }
  setJoypRight(set) {
    this.module._set_joyp_right(this.e, set);
  }
  setJoypSelect(set) {
    this.module._set_joyp_select(this.e, set);
  }
  setJoypStart(set) {
    this.module._set_joyp_start(this.e, set);
  }
  setJoypB(set) {
    this.module._set_joyp_B(this.e, set);
  }
  setJoypA(set) {
    this.module._set_joyp_A(this.e, set);
  }
}
class WebGLRenderer {
  constructor(el) {
    const gl = (this.gl = el.getContext("webgl", {
      preserveDrawingBuffer: true,
    }));
    if (gl === null) {
      throw new Error("unable to create webgl context");
    }
    function compileShader(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(`compileShader failed: ${gl.getShaderInfoLog(shader)}`);
      }
      return shader;
    }
    const vertexShader = compileShader(
      gl.VERTEX_SHADER,
      `attribute vec2 aPos;
        attribute vec2 aTexCoord;
        varying highp vec2 vTexCoord;
        void main(void) {
          gl_Position = vec4(aPos, 0.0, 1.0);
          vTexCoord = aTexCoord;
        }`,
    );
    const fragmentShader = compileShader(
      gl.FRAGMENT_SHADER,
      `varying highp vec2 vTexCoord;
        uniform sampler2D uSampler;
        void main(void) {
          gl_FragColor = texture2D(uSampler, vTexCoord);
        }`,
    );
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`program link failed: ${gl.getProgramInfoLog(program)}`);
    }
    gl.useProgram(program);
    this.aPos = gl.getAttribLocation(program, "aPos");
    this.aTexCoord = gl.getAttribLocation(program, "aTexCoord");
    this.uSampler = gl.getUniformLocation(program, "uSampler");
    this.fbTexture = this.createTexture();
    this.sgbFbTexture = this.createTexture();
    const invLerpClipSpace = (x, max) => 2 * (x / max) - 1;
    const l = invLerpClipSpace(SGB_SCREEN_LEFT, SGB_SCREEN_WIDTH);
    const r = invLerpClipSpace(SGB_SCREEN_RIGHT, SGB_SCREEN_WIDTH);
    const t = -invLerpClipSpace(SGB_SCREEN_TOP, SGB_SCREEN_HEIGHT);
    const b = -invLerpClipSpace(SGB_SCREEN_BOTTOM, SGB_SCREEN_HEIGHT);
    const w = SCREEN_WIDTH / 256,
      sw = SGB_SCREEN_WIDTH / 256;
    const h = SCREEN_HEIGHT / 256,
      sh = SGB_SCREEN_HEIGHT / 256;
    const verts = new Float32Array([
      // fb only
      -1,
      -1,
      0,
      h,
      +1,
      -1,
      w,
      h,
      -1,
      +1,
      0,
      0,
      +1,
      +1,
      w,
      0,
      // sgb fb
      l,
      b,
      0,
      h,
      r,
      b,
      w,
      h,
      l,
      t,
      0,
      0,
      r,
      t,
      w,
      0,
      // sgb border
      -1,
      -1,
      0,
      sh,
      +1,
      -1,
      sw,
      sh,
      -1,
      +1,
      0,
      0,
      +1,
      +1,
      sw,
      0,
    ]);
    const buffer = gl.createBuffer();
    this.gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(this.aPos);
    gl.enableVertexAttribArray(this.aTexCoord);
    gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, gl.FALSE, 16, 0);
    gl.vertexAttribPointer(this.aTexCoord, 2, gl.FLOAT, gl.FALSE, 16, 8);
    gl.uniform1i(this.uSampler, 0);
  }
  createTexture() {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      256,
      256,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    return texture;
  }
  uploadTextures(buffer, sgbBuffer) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.fbTexture);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      SCREEN_WIDTH,
      SCREEN_HEIGHT,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      buffer,
    );
    gl.bindTexture(gl.TEXTURE_2D, this.sgbFbTexture);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      SGB_SCREEN_WIDTH,
      SGB_SCREEN_HEIGHT,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      sgbBuffer,
    );
  }
  renderTextures() {
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0.5, 0.5, 0.5, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (window.vm.canvas.useSgbBorder) {
      gl.bindTexture(gl.TEXTURE_2D, this.fbTexture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 4, 4);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindTexture(gl.TEXTURE_2D, this.sgbFbTexture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 8, 4);
      gl.disable(gl.BLEND);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, this.fbTexture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
}
class Rewind {
  constructor(module, e) {
    this.module = module;
    this.e = e;
    this.joypadBufferPtr = this.module._joypad_new();
    this.statePtr = 0;
    this.bufferPtr = this.module._rewind_new_simple(
      e,
      REWIND_FRAMES_PER_BASE_STATE,
      REWIND_BUFFER_CAPACITY,
    );
    this.module._emulator_set_default_joypad_callback(e, this.joypadBufferPtr);
  }
  destroy() {
    this.module._rewind_delete(this.bufferPtr);
    this.module._joypad_delete(this.joypadBufferPtr);
  }
  get oldestTicks() {
    return this.module._rewind_get_oldest_ticks_f64(this.bufferPtr);
  }
  get newestTicks() {
    return this.module._rewind_get_newest_ticks_f64(this.bufferPtr);
  }
  pushBuffer() {
    if (!this.isRewinding) {
      this.module._rewind_append(this.bufferPtr, this.e);
    }
  }
  get isRewinding() {
    return this.statePtr !== 0;
  }
  beginRewind() {
    if (this.isRewinding) return;
    this.statePtr = this.module._rewind_begin(
      this.e,
      this.bufferPtr,
      this.joypadBufferPtr,
    );
  }
  rewindToTicks(ticks) {
    if (!this.isRewinding) return;
    return (
      this.module._rewind_to_ticks_wrapper(this.statePtr, ticks) === RESULT_OK
    );
  }
  endRewind() {
    if (!this.isRewinding) return;
    this.module._emulator_set_default_joypad_callback(
      this.e,
      this.joypadBufferPtr,
    );
    this.module._rewind_end(this.statePtr);
    this.statePtr = 0;
  }
}
</script>

<style scoped>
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
/* The palette label sits above its input, so it doesn't push the row's
   other controls out of line */
.palette {
  position: relative;
  flex: 0 0 9rem;
}
.palette :deep(.p-inputnumber) {
  width: 100%;
}
.palette :deep(.p-inputnumber-input) {
  width: 100%;
  min-width: 0;
  text-align: center;
}
.palette label {
  position: absolute;
  bottom: 100%;
  left: 0;
  margin-bottom: 0.25rem;
  font-size: 0.875rem;
}
.gamecanvas {
  image-rendering: pixelated;
  image-rendering: -moz-crisp-edges;
  image-rendering: -webkit-crisp-edges;
  image-rendering: crisp-edges;

  /* Fill the available space */
  width: 100%;
  /* Original resolution ratio */
  aspect-ratio: 160 / 144;

  margin: 0; /* binjgb */
  padding: 0; /* binjgb */
  touch-action: none;
  -webkit-touch-callout: none;
  user-select: none;
  -webkit-user-select: none; /* binjgb */
  overflow: hidden;
}

/* Touch layout: the screen alone in the emulator card, with no gaps (the
   line breaks around it, the canvas's text baseline), and the
   volume/palette/fullscreen row under the joypad */
.touch-layout br {
  display: none;
}
.touch-layout .gamecanvas {
  display: block;
}
#touch-controls-row .emulator-controls {
  padding: 1rem 0 0;
}

.touch-card {
  margin-top: 0;
  padding: 0 1rem 1rem;
}
.joypad-area {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding-bottom: 12px; /* JOYPAD_MARGIN */
}

/* The joypad: D-pad on the left, B and A on the right, Select and Start
   centred under them. The buttons are placed in this box. */
#controller {
  position: relative;
  width: 100%;
  height: 184px; /* JOYPAD_HEIGHT */
  max-width: 420px;
  margin: 0 auto;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

#controller_dpad {
  position: absolute;
  /* The cross is drawn 20px inside this box */
  top: -20px;
  left: -12px;
  width: 184px;
  height: 184px;
}

#controller_dpad:before {
  content: "";
  display: block;
  width: 48px;
  height: 48px;
  background: #5c5c5c;
  background: radial-gradient(
    ellipse at center,
    #5c5c5c 0%,
    #555 59%,
    #5c5c5c 60%
  );
  position: absolute;
  left: 68px;
  top: 68px;
}

#controller_left {
  position: absolute;
  left: 20px;
  top: 68px;
  width: 48px;
  height: 48px;
  background: #666;
  background: radial-gradient(ellipse at center, #666 0%, #5c5c5c 80%);
  border-top-left-radius: 4px;
  border-bottom-left-radius: 4px;
}

#controller_right {
  position: absolute;
  left: 116px;
  top: 68px;
  width: 48px;
  height: 48px;
  background: #666;
  background: radial-gradient(ellipse at center, #666 0%, #5c5c5c 80%);
  border-top-right-radius: 4px;
  border-bottom-right-radius: 4px;
}

#controller_up {
  position: absolute;
  left: 68px;
  top: 20px;
  width: 48px;
  height: 48px;
  background: #666;
  background: radial-gradient(ellipse at center, #666 0%, #5c5c5c 80%);
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
}

#controller_down {
  position: absolute;
  left: 68px;
  top: 116px;
  width: 48px;
  height: 48px;
  background: #666;
  background: radial-gradient(ellipse at center, #666 0%, #5c5c5c 80%);
  border-bottom-left-radius: 4px;
  border-bottom-right-radius: 4px;
}

#controller_a {
  position: absolute;
  top: 4px;
  right: 8px;
}

#controller_b {
  position: absolute;
  top: 44px;
  right: 88px;
}

.roundBtn {
  display: flex;
  justify-content: center;
  align-items: center;
  font-weight: bold;
  font-size: 32px;
  color: #440f1f;
  line-height: 64px;
  width: 64px;
  height: 64px;
  border-radius: 64px;
  background: #870a4c;
  background: radial-gradient(ellipse at center, #ab1465 0%, #8b1e57 100%);
  box-shadow: 0px 4px 5px rgba(0, 0, 0, 0.2);
}

.capsuleBtn {
  font-weight: bold;
  font-size: 10px;
  color: #111;
  display: flex;
  justify-content: center;
  align-items: center;
  line-height: 40px;
  text-transform: uppercase;
  width: 64px;
  height: 32px;
  border-radius: 40px;
  background: #222;
  background: radial-gradient(ellipse at center, #666 0%, #555 100%);
  box-shadow: 0px 4px 5px rgba(0, 0, 0, 0.2);
}

#controller_start {
  position: absolute;
  bottom: 0;
  left: calc(50% + 8px);
}

#controller_select {
  position: absolute;
  bottom: 0;
  right: calc(50% + 8px);
}

.btnPressed {
  opacity: 0.5;
}

/* Small devices in landscape */
@media only screen and (max-device-width: 300px) and (orientation: landscape) {
  html,
  body {
    height: 100%;
  }
  body {
    display: flex;
    justify-content: center;
    align-items: center;
  }

  #game:after {
    content: "PLEASE ROTATE ↻";
    font-size: 24px;
    font-weight: bold;
    color: #fff;
  }

  #game canvas {
    display: none;
    max-width: 480px;
  }

  #controller {
    display: none;
  }
}
</style>

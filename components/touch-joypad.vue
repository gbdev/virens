<!--
  On-screen joypad for touch screens, shared by the GB/GBC and GBA players.
  It gets its own card under the emulator one (teleported to the
  #touch-controls slot in the game page), so it never covers the screen,
  and the card reaches the bottom of the screen with the joypad at its
  bottom: game and joypad fill the screen, the rest of the page is below.

  D-pad on the left, B and A on the right, Select and Start centred under
  them; with `shoulders`, L and R above them (GBA).

  Emits `button` (name, pressed) whenever a button goes down or up, with
  name one of A, B, Start, Select, Up, Down, Left, Right, L, R.
-->
<template>
  <Teleport to="#touch-controls">
    <div class="card mb-0 touch-card" v-show="visible">
      <div class="joypad-area" ref="joypadArea" :style="joypadAreaStyle">
        <div class="joypad" :style="{ zoom: joypadZoom }">
          <div v-if="shoulders" class="shoulders">
            <div
              v-for="name in ['L', 'R']"
              :key="name"
              :class="[
                'shoulderBtn',
                'shoulder' + name,
                { btnPressed: pressed[name] },
              ]"
              @touchstart.prevent="set(name, true)"
              @touchend.prevent="set(name, false)"
              @touchcancel.prevent="set(name, false)"
            >
              {{ name }}
            </div>
          </div>
          <div class="controller">
            <div
              class="dpad"
              @touchstart.prevent="dpadTouch"
              @touchmove.prevent="dpadTouch"
              @touchend.prevent="dpadRelease"
              @touchcancel.prevent="dpadRelease"
            >
              <div
                v-for="dir in ['Left', 'Right', 'Up', 'Down']"
                :key="dir"
                :class="['dpad' + dir, { btnPressed: pressed[dir] }]"
              ></div>
            </div>
            <div
              v-for="name in ['Select', 'Start']"
              :key="name"
              :class="[
                'capsuleBtn',
                'btn' + name,
                { btnPressed: pressed[name] },
              ]"
              @touchstart.prevent="set(name, true)"
              @touchend.prevent="set(name, false)"
              @touchcancel.prevent="set(name, false)"
            >
              {{ name }}
            </div>
            <div
              v-for="name in ['B', 'A']"
              :key="name"
              :class="['roundBtn', 'btn' + name, { btnPressed: pressed[name] }]"
              @touchstart.prevent="set(name, true)"
              @touchend.prevent="set(name, false)"
              @touchcancel.prevent="set(name, false)"
            >
              {{ name }}
            </div>
          </div>
        </div>
      </div>
      <!-- The player's volume/fullscreen row goes here, under the joypad
           (just below the bottom of the screen) -->
      <div id="touch-controls-row"></div>
    </div>
  </Teleport>
</template>

<script setup>
const props = defineProps({
  // Show the joypad (a touch screen is in use)
  visible: Boolean,
  // Add the L and R shoulder buttons (GBA)
  shoulders: Boolean,
  // Any value that changes when the layout above the joypad does (e.g. the
  // game screen showing up), to fit the joypad again
  layoutKey: [String, Number],
});
const emit = defineEmits(["button"]);

// Size of the joypad box (see the styles below), the shoulder buttons row
// above it, and the room kept under it
const CONTROLLER_HEIGHT = 184;
const SHOULDERS_HEIGHT = 52;
const JOYPAD_MARGIN = 12;
// Centre of the d-pad that doesn't press any direction, as a fraction of
// its half-width
const DPAD_DEADZONE = 0.1;

const pressed = reactive({});

function set(name, down) {
  if (!!pressed[name] == down) return;
  pressed[name] = down;
  emit("button", name, down);
}

// The direction(s) under the finger: the d-pad is split along its
// diagonals, so a touch near a corner presses two directions
function dpadTouch(event) {
  const rect = event.currentTarget.getBoundingClientRect();
  const touch = event.targetTouches[0];
  const x = (2 * (touch.clientX - rect.left)) / rect.width - 1;
  const y = (2 * (touch.clientY - rect.top)) / rect.height - 1;

  if (Math.abs(x) > DPAD_DEADZONE) {
    if (y > x && y < -x) {
      set("Right", false);
      set("Left", true);
    } else if (y < x && y > -x) {
      set("Left", false);
      set("Right", true);
    }
  } else {
    set("Left", false);
    set("Right", false);
  }

  if (Math.abs(y) > DPAD_DEADZONE) {
    if (x > y && x < -y) {
      set("Down", false);
      set("Up", true);
    } else if (x < y && x > -y) {
      set("Up", false);
      set("Down", true);
    }
  } else {
    set("Up", false);
    set("Down", false);
  }
}

function dpadRelease() {
  for (const dir of ["Left", "Right", "Up", "Down"]) set(dir, false);
}

// Hidden (keyboard in use): let go of everything held
watch(
  () => props.visible,
  (on) => {
    if (!on) for (const name in pressed) set(name, false);
  },
);

// Height that takes the joypad down to the bottom of the screen, and its
// scale when the screen is too short for it
const joypadArea = ref(null);
const joypadAreaHeight = ref(0);
const joypadZoom = ref(1);

const joypadAreaStyle = computed(() =>
  joypadAreaHeight.value ? { minHeight: `${joypadAreaHeight.value}px` } : {},
);

// Size the joypad area so the joypad ends at the bottom of the screen
// (window height, which follows the mobile browser bars showing/hiding),
// once the layout above it is final
function fit() {
  nextTick(() =>
    requestAnimationFrame(() => {
      const area = joypadArea.value;
      if (!props.visible || !area) return;
      const top = area.getBoundingClientRect().top + window.scrollY;
      const room = window.innerHeight - top;
      const height =
        CONTROLLER_HEIGHT + (props.shoulders ? SHOULDERS_HEIGHT : 0);
      joypadAreaHeight.value = Math.max(0, room);
      // Shrink the joypad (down to 3/4) if it doesn't fit under the game
      joypadZoom.value = Math.max(
        0.75,
        Math.min(1, (room - JOYPAD_MARGIN) / height),
      );
    }),
  );
}

watch(
  () => props.visible,
  (on) => {
    if (on) {
      fit();
      window.addEventListener("resize", fit);
    } else {
      window.removeEventListener("resize", fit);
    }
  },
  { immediate: true },
);
watch(() => props.layoutKey, fit);

onUnmounted(() => window.removeEventListener("resize", fit));
</script>

<style scoped>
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

.joypad,
.joypad * {
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

/* L and R at the top corners, rounded on the outer top corner where they
   wrap around the console */
.shoulders {
  display: flex;
  justify-content: space-between;
  max-width: 420px;
  height: 40px;
  margin: 0 auto 12px; /* SHOULDERS_HEIGHT in all */
}
.shoulderBtn {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 104px;
  height: 40px;
  font-weight: bold;
  font-size: 16px;
  color: #222;
  border-radius: 8px;
  background: radial-gradient(ellipse at center, #666 0%, #555 100%);
  box-shadow: 0px 4px 5px rgba(0, 0, 0, 0.2);
}
.shoulderL {
  border-top-left-radius: 28px;
}
.shoulderR {
  border-top-right-radius: 28px;
}

/* The buttons are placed in this box */
.controller {
  position: relative;
  width: 100%;
  height: 184px; /* CONTROLLER_HEIGHT */
  max-width: 420px;
  margin: 0 auto;
}

.dpad {
  position: absolute;
  /* The cross is drawn 20px inside this box */
  top: -20px;
  left: -12px;
  width: 184px;
  height: 184px;
}

.dpad:before {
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

.dpadLeft,
.dpadRight,
.dpadUp,
.dpadDown {
  position: absolute;
  width: 48px;
  height: 48px;
  background: #666;
  background: radial-gradient(ellipse at center, #666 0%, #5c5c5c 80%);
}
.dpadLeft {
  left: 20px;
  top: 68px;
  border-top-left-radius: 4px;
  border-bottom-left-radius: 4px;
}
.dpadRight {
  left: 116px;
  top: 68px;
  border-top-right-radius: 4px;
  border-bottom-right-radius: 4px;
}
.dpadUp {
  left: 68px;
  top: 20px;
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
}
.dpadDown {
  left: 68px;
  top: 116px;
  border-bottom-left-radius: 4px;
  border-bottom-right-radius: 4px;
}

.btnA {
  position: absolute;
  top: 4px;
  right: 8px;
}
.btnB {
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

.btnStart {
  position: absolute;
  bottom: 0;
  left: calc(50% + 8px);
}
.btnSelect {
  position: absolute;
  bottom: 0;
  right: calc(50% + 8px);
}

.btnPressed {
  opacity: 0.5;
}
</style>

import { ref, onMounted, onBeforeUnmount } from "vue";

// Gamepads, for the GB/GBC and GBA players: the console buttons held on all
// the connected gamepads, read in the browser's "standard" layout. The right
// face button is A, the bottom one B, shoulders and triggers L and R, and
// the d-pad and left stick are the directions. Controllers the browser
// doesn't report as "standard" are read the same way: most follow it closely
// enough, while guessing another layout tends to lose Start and the d-pad.

const GAMEPAD_BUTTONS = {
  1: "A",
  0: "B",
  4: "L",
  6: "L",
  5: "R",
  7: "R",
  8: "Select",
  9: "Start",
  12: "Up",
  13: "Down",
  14: "Left",
  15: "Right",
};

// How far the left stick goes before it presses a direction
const STICK_THRESHOLD = 0.5;

export function gamepadButtons() {
  const held = new Set();
  for (const gamepad of navigator.getGamepads?.() || []) {
    if (!gamepad?.connected) continue;
    gamepad.buttons.forEach((button, index) => {
      if (button.pressed && GAMEPAD_BUTTONS[index]) {
        held.add(GAMEPAD_BUTTONS[index]);
      }
    });
    const [x = 0, y = 0] = gamepad.axes;
    if (x < -STICK_THRESHOLD) held.add("Left");
    if (x > STICK_THRESHOLD) held.add("Right");
    if (y < -STICK_THRESHOLD) held.add("Up");
    if (y > STICK_THRESHOLD) held.add("Down");
  }
  return held;
}

// Calls press(name, down) for each button that went down or up since the
// last call, given what was held then; returns what is held now
export function updateGamepadButtons(previous, press) {
  const held = gamepadButtons();
  for (const name of held) if (!previous.has(name)) press(name, true);
  for (const name of previous) if (!held.has(name)) press(name, false);
  return held;
}

// A gamepad's name, without the codes browsers add to it: Chrome appends
// "(STANDARD GAMEPAD Vendor: 045e Product: 0b13)", Firefox prepends
// "045e-0b13-"
function gamepadName(gamepad) {
  const name = gamepad.id
    .replace(/\s*\((STANDARD GAMEPAD\s*)?Vendor:.*\)\s*$/i, "")
    .replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, "")
    .trim();
  return name || "Gamepad";
}

// The controller family, for its button labels: from the USB vendor in the
// id (Microsoft, Sony, Nintendo) or failing that its name
function gamepadFamily(gamepad) {
  const id = gamepad.id.toLowerCase();
  const vendor = (id.match(/vendor: ([0-9a-f]{4})/) ||
    id.match(/^([0-9a-f]{4})-[0-9a-f]{4}-/) ||
    [])[1];
  if (vendor == "045e" || /xbox|x-box|xinput/.test(id)) return "xbox";
  if (vendor == "054c" || /dualsense|dualshock|playstation/.test(id)) {
    return "playstation";
  }
  if (vendor == "057e" || /nintendo|pro controller|joy-con/.test(id)) {
    return "nintendo";
  }
  return "generic";
}

// Each console button, as labelled on the gamepad it's read from (see
// GAMEPAD_BUTTONS): the same position has a different name on each family
const GAMEPAD_LABELS = {
  xbox: {
    A: "B",
    B: "A",
    Start: "Menu",
    Select: "View",
    L: "LB / LT",
    R: "RB / RT",
  },
  playstation: {
    A: "○",
    B: "✕",
    Start: "Options",
    Select: "Share / Create",
    L: "L1 / L2",
    R: "R1 / R2",
  },
  nintendo: {
    A: "A",
    B: "B",
    Start: "+",
    Select: "−",
    L: "L / ZL",
    R: "R / ZR",
  },
  generic: {
    A: "Right face button",
    B: "Bottom face button",
    Start: "Start",
    Select: "Select",
    L: "Left shoulder / trigger",
    R: "Right shoulder / trigger",
  },
};

export function gamepadLabel(family, button) {
  if (button == "D-pad") return "D-pad or left stick";
  return GAMEPAD_LABELS[family]?.[button] ?? "";
}

// The connected gamepads ({ name, family }), kept up to date. Browsers only
// show a gamepad to the page once a button is pressed on it, so it's empty
// until then. Empty on the server too, read on the client once mounted
export function useConnectedGamepads() {
  const gamepads = ref([]);
  const update = () => {
    gamepads.value = [...(navigator.getGamepads?.() || [])]
      .filter((gamepad) => gamepad?.connected)
      .map((gamepad) => ({
        name: gamepadName(gamepad),
        family: gamepadFamily(gamepad),
      }));
  };
  onMounted(() => {
    update();
    window.addEventListener("gamepadconnected", update);
    window.addEventListener("gamepaddisconnected", update);
  });
  onBeforeUnmount(() => {
    window.removeEventListener("gamepadconnected", update);
    window.removeEventListener("gamepaddisconnected", update);
  });
  return gamepads;
}

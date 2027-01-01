// What visitors can do in the room. Pure functions, so they can be tested without GitHub.
const HOUR = 36e5;
const LOGIN = /^[a-z\d](?:[a-z\d-]{0,38})(?:\[bot\])?$/i;
const MAX_PER_RUN = 5; // per visitor, so one person cannot flood the room

const since = (iso, now) => (iso ? now - new Date(iso) : Infinity);

// The exact issue titles the room understands. Nothing else in an issue is ever read.
export const ACTIONS = {
  "room: flip the lamp": {
    did: "flipped the lamp",
    run(state) {
      state.lamp.on = !state.lamp.on;
      return state.lamp.on ? "Click. The lamp is on." : "Click. The lamp is off, and the harbour looks better for it.";
    },
  },
  "room: feed the cat": {
    did: "fed the cat",
    run(state, login, now) {
      const again = since(state.cat.fedAt, now) < 24 * HOUR;
      state.cat.fedAt = now.toISOString();
      return again ? "The cat has eaten today and ate again anyway." : "The cat is up and eating. It will be awake for a day.";
    },
  },
  "room: water the plant": {
    did: "watered the plant",
    run(state, login, now) {
      if (since(state.plant.wateredAt, now) < 12 * HOUR) return "The soil is still wet, so the plant stays as it is. Try tomorrow.";
      state.plant.wateredAt = now.toISOString();
      state.plant.level = Math.min(6, state.plant.level + 1);
      return state.plant.level >= 5 ? "Watered. The plant is in flower." : "Watered. The plant grew a leaf.";
    },
  },
  "room: sign the log": {
    did: "signed the log",
    run(state, login) {
      const known = state.log.recent.some((n) => n.toLowerCase() === login.toLowerCase());
      state.log.recent = [login, ...state.log.recent.filter((n) => n.toLowerCase() !== login.toLowerCase())].slice(0, 20);
      if (!known) state.log.total++;
      return "Your name is at the top of the ship's log.";
    },
  },
};

export const actionFor = (title) => {
  const key = String(title).trim().replace(/\s+/g, " ").toLowerCase();
  return Object.hasOwn(ACTIONS, key) ? ACTIONS[key] : undefined;
};

// Issues arrive oldest first. Returns what to answer on each one.
export function applyVisits(state, issues, now = new Date()) {
  const perVisitor = new Map();
  const replies = [];
  for (const { number, title, login } of issues) {
    const action = actionFor(title);
    if (!action || !LOGIN.test(login)) continue;
    const count = (perVisitor.get(login) || 0) + 1;
    perVisitor.set(login, count);
    if (count > MAX_PER_RUN) {
      replies.push({ number, text: "That was a lot of visits at once, so this one was skipped. Come back later." });
      continue;
    }
    replies.push({ number, text: action.run(state, login, now) });
    state.last = { login, did: action.did };
  }
  return replies;
}

// Three days without water and the plant loses a leaf, down to two
export function passTime(state, now = new Date()) {
  const { plant } = state;
  const last = Math.max(...[plant.wateredAt, plant.wiltedAt].map((d) => (d ? +new Date(d) : 0)));
  if (!last) plant.wiltedAt = now.toISOString();
  else if (now - last > 72 * HOUR && plant.level > 2) {
    plant.level--;
    plant.wiltedAt = now.toISOString();
  }
}

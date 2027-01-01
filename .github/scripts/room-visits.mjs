// Lets visitors change the room through issues.
//   node .github/scripts/room-visits.mjs apply   reads open "room:" issues, updates room/state.json, redraws
//   node .github/scripts/room-visits.mjs reply   answers and closes the issues that were applied
// Issue titles are only compared with a fixed list. They never reach a shell or the page.
import { readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { actionFor, applyVisits, passTime } from "./lib/visitors.mjs";
import { render } from "./render-room.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const repo = process.env.GITHUB_REPOSITORY;
const owner = repo.split("/")[0];
const statePath = path.join(root, "room", "state.json");
const readmePath = path.join(root, "README.md");
const repliesPath = path.join(process.env.RUNNER_TEMP || "/tmp", "room-replies.json");

async function api(route, method = "GET", body) {
  const res = await fetch(`https://api.github.com/repos/${repo}${route}`, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      "User-Agent": `${owner}-profile-readme`,
    },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status} on ${method} ${route}: ${await res.text()}`);
  return res.json();
}

if (process.argv[2] === "apply") {
  const now = new Date();
  const open = await api("/issues?state=open&sort=created&direction=asc&per_page=100");
  const visits = open
    .filter((i) => !i.pull_request && actionFor(i.title))
    .map((i) => ({ number: i.number, title: i.title, login: i.user.login }))
    .sort((a, b) => a.number - b.number);
  const state = JSON.parse(await readFile(statePath, "utf8"));
  const replies = applyVisits(state, visits, now);
  passTime(state, now);
  await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`);
  await writeFile(repliesPath, JSON.stringify(replies));
  await render(now);
  if (state.last) {
    const { login, did } = state.last;
    const readme = await readFile(readmePath, "utf8");
    const line = `Last visitor: <a href="https://github.com/${login.replace("[bot]", "")}">@${login}</a> ${did}.`;
    await writeFile(readmePath, readme.replace(/(<!-- VISITOR:START -->)[\s\S]*?(<!-- VISITOR:END -->)/, (_, a, b) => a + line + b));
  }
  console.log(`${replies.length} visit(s) applied.`);
} else if (process.argv[2] === "reply") {
  for (const { number, text } of JSON.parse(await readFile(repliesPath, "utf8"))) {
    await api(`/issues/${number}/comments`, "POST", {
      body: `${text}\n\nThe [profile](https://github.com/${owner}) shows it within about five minutes, once GitHub refreshes its image cache.`,
    });
    await api(`/issues/${number}`, "PATCH", { state: "closed", state_reason: "completed" });
  }
  await rm(repliesPath);
} else {
  throw new Error("Use: room-visits.mjs apply | reply");
}

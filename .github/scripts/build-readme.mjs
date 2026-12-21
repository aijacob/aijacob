// Rebuilds the tool tables and the tool count in README.md from your live public repos.
// No dependencies. Runs in GitHub Actions (Node 20+) or locally:
//   GITHUB_TOKEN=xxx node .github/scripts/build-readme.mjs
// Local test without the network: REPOS_JSON=path/to/repos.json node .github/scripts/build-readme.mjs

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const config = JSON.parse(await readFile(path.join(root, "profile.config.json"), "utf8"));
const readmePath = path.join(root, "README.md");

async function fetchRepos(user) {
  if (process.env.REPOS_JSON) return JSON.parse(await readFile(process.env.REPOS_JSON, "utf8"));
  const headers = { Accept: "application/vnd.github+json", "User-Agent": `${user}-profile-readme` };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const repos = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(`https://api.github.com/users/${user}/repos?type=owner&per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
    const batch = await res.json();
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

function clean(text, max = 120) {
  let t = (text || "").replace(/\s+/g, " ").trim().replace(/\|/g, "/").replace(/[.\s]+$/, "");
  if (t.length > max) t = t.slice(0, t.lastIndexOf(" ", max - 1)).replace(/[,;:]+$/, "") + "...";
  return t || "No description yet";
}

function pickCategory(repo) {
  const override = config.overrides[repo.name];
  if (override?.category) return override.category;
  const topics = repo.topics || [];
  const explicit = topics.find((t) => t.startsWith("profile-"));
  if (explicit) {
    const id = explicit.slice("profile-".length);
    if (config.categories.some((c) => c.id === id)) return id;
  }
  for (const cat of config.categories) if (cat.topics.some((t) => topics.includes(t))) return cat.id;
  return "more";
}

function table(repos) {
  const rows = repos.map((r) => {
    const desc = config.overrides[r.name]?.description || clean(r.description);
    const stars = r.stargazers_count ? `★ ${r.stargazers_count}` : "";
    return `| [${r.name}](${r.html_url}) | ${desc} | ${stars} |`;
  });
  return ["| Repo | What it does | Stars |", "|---|---|---|", ...rows].join("\n");
}

function replaceBetween(text, name, content) {
  const start = `<!-- ${name}:START -->`;
  const end = `<!-- ${name}:END -->`;
  const a = text.indexOf(start);
  const b = text.indexOf(end);
  if (a === -1 || b === -1 || b < a) throw new Error(`Markers ${start} / ${end} missing in README.md`);
  return text.slice(0, a + start.length) + content + text.slice(b);
}

const all = await fetchRepos(config.user);
const repos = all.filter(
  (r) => !r.fork && !r.archived && !r.private && !r.disabled && !config.exclude.includes(r.name)
);

const groups = new Map(config.categories.map((c) => [c.id, []]));
for (const r of repos) groups.get(pickCategory(r)).push(r);

const sections = [];
for (const cat of config.categories) {
  const list = groups.get(cat.id);
  if (!list.length) continue;
  list.sort((x, y) => (y.stargazers_count - x.stargazers_count) || x.name.localeCompare(y.name));
  const noun = list.length === 1 ? "repo" : "repos";
  sections.push(
    `<details${cat.open ? " open" : ""}>\n<summary><b>${cat.title}</b> (${list.length} ${noun})</summary>\n\n${table(list)}\n\n</details>`
  );
}

const count = repos.length;
const badge = `\n  <img src="https://img.shields.io/badge/Open%20source%20tools-${count}-2EA043?style=flat-square" alt="Open source tools"/>\n  `;

let readme = await readFile(readmePath, "utf8");
const before = readme;
readme = replaceBetween(readme, "TOOLS", `\n\n${sections.join("\n\n")}\n\n`);
readme = replaceBetween(readme, "COUNT", badge);

if (readme !== before) {
  await writeFile(readmePath, readme);
  console.log(`README updated: ${count} tools in ${sections.length} sections.`);
} else {
  console.log(`No change: ${count} tools.`);
}

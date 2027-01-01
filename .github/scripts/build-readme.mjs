// Rebuilds the library and the tool tables in README.md, and writes room/books.json, from your live public repos.
// No dependencies. Runs in GitHub Actions (Node 20+) or locally:
//   GITHUB_TOKEN=xxx node .github/scripts/build-readme.mjs
// Local test without the network: REPOS_JSON=path/to/repos.json node .github/scripts/build-readme.mjs

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PER_SHELF } from "./lib/library.mjs";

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
const books = [];
for (const cat of config.categories) {
  const list = groups.get(cat.id);
  if (!list.length) continue;
  list.sort((x, y) => (y.stargazers_count - x.stargazers_count) || x.name.localeCompare(y.name));
  books.push(...list.map((r) => ({ name: r.name, url: r.html_url, category: cat.id, stars: r.stargazers_count, about: config.overrides[r.name]?.description || clean(r.description) })));
  const noun = list.length === 1 ? "repo" : "repos";
  sections.push(
    `<details${cat.open ? " open" : ""}>\n<summary><b>${cat.title}</b> (${list.length} ${noun})</summary>\n\n${table(list)}\n\n</details>`
  );
}

// One picture per book and no spaces between them, or the shelves break
const attr = (t) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const picture = (file, alt, width) => `<img align="top" src="assets/library/${file}.svg" alt="${attr(alt)}" width="${width}%"/>`;
const slot = Math.floor(1e5 / PER_SHELF) / 1000;
const rest = (PER_SHELF - (books.length % PER_SHELF)) % PER_SHELF;
const library = [
  picture("_sign", `The library: ${books.length} books, every one a repo`, 100),
  ...books.map((b) => `<a href="${b.url}">${picture(b.name, `${b.name}: ${b.about}`, slot)}</a>`),
  rest ? picture("_rest", "", Math.floor(slot * rest * 1000) / 1000) : "",
].join("");
await writeFile(path.join(root, "room", "books.json"), `${JSON.stringify(books.map(({ about, ...b }) => b), null, 1)}\n`);

const count = repos.length;

let readme = await readFile(readmePath, "utf8");
const before = readme;
readme = replaceBetween(readme, "LIBRARY", library);
readme = replaceBetween(readme, "TOOLS", `\n\n${sections.join("\n\n")}\n\n`);

if (readme !== before) {
  await writeFile(readmePath, readme);
  console.log(`README updated: ${count} tools in ${sections.length} sections.`);
} else {
  console.log(`No change: ${count} tools.`);
}

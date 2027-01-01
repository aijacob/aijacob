// Collects the GitHub numbers the room shows and writes them to room/data.json,
// then draws the room, so the profile does not depend on a third-party image service being up.
// No dependencies. Runs in GitHub Actions (Node 20+) or locally:
//   GITHUB_TOKEN=xxx node .github/scripts/build-stats.mjs
// Local test without the network: STATS_JSON=path/to/response.json node .github/scripts/build-stats.mjs

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { render } from "./render-room.mjs";
import { plain } from "./lib/pixel.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const config = JSON.parse(await readFile(path.join(root, "profile.config.json"), "utf8"));

const QUERY = `query ($login: String!, $after: String) {
  user(login: $login) {
    contributionsCollection {
      totalCommitContributions
      commitContributionsByRepository(maxRepositories: 100) {
        repository { name owner { login } }
        contributions { totalCount }
      }
    }
    pullRequests { totalCount }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      pageInfo { hasNextPage endCursor }
      nodes {
        name
        isArchived
        isDisabled
        stargazerCount
        defaultBranchRef { target { ... on Commit { history(first: 20) { nodes { messageHeadline committedDate author { user { login } } } } } } }
        languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
      }
    }
  }
}`;

async function graphql(query, variables) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": `${config.user}-profile-readme`,
    },
    body: JSON.stringify({ query, variables: { login: config.user, ...variables } }),
  });
  const body = await res.json();
  if (!res.ok || body.errors || !body.data?.user) {
    throw new Error(`GitHub GraphQL ${res.status}: ${JSON.stringify(body.errors || body)}`);
  }
  return body.data.user;
}

// The test file is the GraphQL response plus a "days" object: { "2026-12-28": 3, ... }
const sample = process.env.STATS_JSON ? JSON.parse(await readFile(process.env.STATS_JSON, "utf8")) : null;
const query = (after) => (sample ? sample.data.user : graphql(QUERY, { after }));

const isOwnRepo = (repo) => repo.owner.login === config.user && config.exclude.includes(repo.name);

// Contributions per day since the account's first active year, read a quarter at a time.
// Commits to the profile repo are left out, or this workflow would keep the streak alive on its own.
async function contributionDays() {
  if (sample) return new Map(Object.entries(sample.days));
  const { contributionsCollection } = await graphql(
    `query ($login: String!) { user(login: $login) { contributionsCollection { contributionYears } } }`, {});
  const now = new Date();
  const days = new Map();
  const own = new Map();
  for (const year of [...contributionsCollection.contributionYears].sort()) {
    for (let q = 0; q < 4; q++) {
      const from = new Date(Date.UTC(year, q * 3, 1));
      const to = new Date(Math.min(Date.UTC(year, q * 3 + 3, 1) - 1000, now));
      if (from > now) break;
      const c = (await graphql(`query ($login: String!, $from: DateTime!, $to: DateTime!) {
        user(login: $login) {
          contributionsCollection(from: $from, to: $to) {
            contributionCalendar { weeks { contributionDays { date contributionCount } } }
            commitContributionsByRepository(maxRepositories: 100) {
              repository { name owner { login } }
              contributions(first: 100) { nodes { occurredAt commitCount } }
            }
          }
        }
      }`, { from: from.toISOString(), to: to.toISOString() })).contributionsCollection;
      for (const w of c.contributionCalendar.weeks) {
        for (const d of w.contributionDays) days.set(d.date, Math.max(days.get(d.date) || 0, d.contributionCount));
      }
      for (const { repository, contributions } of c.commitContributionsByRepository) {
        if (!isOwnRepo(repository)) continue;
        for (const n of contributions.nodes) own.set(n.occurredAt.slice(0, 10), n.commitCount);
      }
    }
  }
  const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0);
  console.log(`Contributions: ${sum(days)} in total, ${sum(own)} of them commits to the profile repo.`);
  for (const [date, n] of own) days.set(date, Math.max(0, (days.get(date) || 0) - n));
  return days;
}

function streaks(days) {
  const dates = [...days.keys()].sort();
  const today = dates.at(-1);
  let run = null;
  let longest = { length: 0 };
  let total = 0;
  let first = null;
  let last = null;
  for (const date of dates) {
    const n = days.get(date);
    total += n;
    if (!n) {
      if (date !== today) run = null; // today is not over yet
      continue;
    }
    first ||= date;
    last = date;
    run = run ? { ...run, end: date, length: run.length + 1 } : { start: date, end: date, length: 1 };
    if (run.length > longest.length) longest = run;
  }
  return { total, first, last, today, longest, current: run || { length: 0 } };
}

const user = await query(null);
const repos = [...user.repositories.nodes];
let pageInfo = user.repositories.pageInfo;
while (pageInfo.hasNextPage) {
  const next = (await query(pageInfo.endCursor)).repositories;
  repos.push(...next.nodes);
  pageInfo = next.pageInfo;
}

// Commits to the profile repo are left out: this workflow makes some of them,
// and counting them would change the card, and so commit again, every day.
const own = user.contributionsCollection.commitContributionsByRepository
  .filter((c) => isOwnRepo(c.repository))
  .reduce((n, c) => n + c.contributions.totalCount, 0);

// The newest commit of each repo that says something: no merges, releases, CI or dependency chores,
// and no message twice when the same change went to several repos
const chore = /^(merge|bump|revert|release|ci|chore|build|docs|test|style)\b|^v?\d+\.\d+|\d+\.\d+\.\d+|dependenc|changelog/i;
const seen = new Set();
const commits = [];
const candidates = repos
  .filter((r) => !config.exclude.includes(r.name))
  .flatMap((r) =>
    (r.defaultBranchRef?.target?.history?.nodes || [])
      .filter((n) => n.author?.user?.login === config.user && !chore.test(n.messageHeadline))
      .map((n) => ({ repo: r.name, message: plain(n.messageHeadline.replace(/\s*\(#\d+\)$/, "")), at: n.committedDate }))
  )
  .sort((a, b) => b.at.localeCompare(a.at));
for (const { repo, message } of candidates) {
  if (commits.length === 6) break;
  if (seen.has(repo) || seen.has(message)) continue;
  seen.add(repo).add(message);
  commits.push({ repo, message });
}

const totals = new Map();
for (const r of repos) {
  if (config.exclude.includes(r.name)) continue;
  for (const { size, node } of r.languages.edges) {
    const cur = totals.get(node.name) || { name: node.name, color: node.color || "#858585", size: 0 };
    cur.size += size;
    totals.set(node.name, cur);
  }
}
const langs = [...totals.values()].sort((a, b) => b.size - a.size).slice(0, 6);
if (!langs.length) throw new Error("No languages returned");

const days = await contributionDays();
const s = streaks(days);

// 53 weeks, each starting on a Sunday, ending with this one
const sunday = new Date(`${s.today}T00:00:00Z`);
sunday.setUTCDate(sunday.getUTCDate() - sunday.getUTCDay());
const weeks = Array.from({ length: 53 }, (_, i) => {
  const date = new Date(sunday);
  date.setUTCDate(date.getUTCDate() - (52 - i) * 7);
  const start = date.toISOString().slice(0, 10);
  let count = 0;
  for (let d = 0; d < 7; d++) {
    count += days.get(date.toISOString().slice(0, 10)) || 0;
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return { start, count };
});

const data = {
  tools: repos.filter((r) => !r.isArchived && !r.isDisabled && !config.exclude.includes(r.name)).length,
  stars: repos.reduce((n, r) => n + r.stargazerCount, 0),
  commits12m: user.contributionsCollection.totalCommitContributions - own,
  pulls: user.pullRequests.totalCount,
  streak: { current: s.current.length, longest: s.longest.length },
  languages: langs.map(({ name, color, size }) => ({ name, color, size })),
  commits,
  weeks,
};
await writeFile(path.join(root, "room", "data.json"), `${JSON.stringify(data, null, 1)}\n`);
await render();

console.log(`Streaks: current ${s.current.length}, longest ${s.longest.length}, total ${s.total}.`);
console.log(`Room data: ${data.tools} tools, ${data.stars} stars, ${data.commits12m} commits; ${commits.map((c) => c.repo).join(", ")}.`);

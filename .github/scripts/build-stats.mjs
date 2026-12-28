// Draws the GitHub stats, top languages and streak cards as SVG files in assets/,
// so the profile does not depend on a third-party image service being up.
// No dependencies. Runs in GitHub Actions (Node 20+) or locally:
//   GITHUB_TOKEN=xxx node .github/scripts/build-stats.mjs
// Local test without the network: STATS_JSON=path/to/response.json node .github/scripts/build-stats.mjs

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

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
    issues { totalCount }
    repositoriesContributedTo(contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]) { totalCount }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      pageInfo { hasNextPage endCursor }
      nodes {
        name
        stargazerCount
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

const stats = [
  ["star", "Total stars", repos.reduce((n, r) => n + r.stargazerCount, 0)],
  ["commit", "Commits (last year)", user.contributionsCollection.totalCommitContributions - own],
  ["pr", "Pull requests", user.pullRequests.totalCount],
  ["issue", "Issues", user.issues.totalCount],
  ["repo", "Contributed to", user.repositoriesContributedTo.totalCount],
];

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
const langTotal = langs.reduce((n, l) => n + l.size, 0);

// Octicons, 16px (MIT, github.com/primer/octicons)
const ICONS = {
  star: "M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z",
  commit: "M11.93 8.5a4.002 4.002 0 0 1-7.86 0H.75a.75.75 0 0 1 0-1.5h3.32a4.002 4.002 0 0 1 7.86 0h3.32a.75.75 0 0 1 0 1.5Zm-1.43-.75a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z",
  pr: "M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354ZM3.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm8.25.75a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z",
  issue: "M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Z",
  repo: "M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z",
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = (n) => n.toLocaleString("en-US");

// Same colours as the streak card below them; they read on light and dark pages.
function card(width, title, body, height = 165) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
<style>text{font-family:"Segoe UI",Ubuntu,"Helvetica Neue",Sans-Serif}.t{font-size:18px;font-weight:600;fill:#006AFF}.l{font-size:14px;fill:#417E87}.v{font-size:14px;font-weight:700;fill:#417E87}.s{font-size:12px;fill:#417E87}</style>
${body}
</svg>
`;
}

const heading = (title) => `<text class="t" x="20" y="28">${esc(title)}</text>\n`;

const statRows = stats.map(([icon, label, value], i) => {
  const y = 54 + i * 24;
  return `<path transform="translate(20 ${y - 12})" fill="#0579C3" fill-rule="evenodd" d="${ICONS[icon]}"/><text class="l" x="46" y="${y}">${esc(label)}</text><text class="v" x="290" y="${y}" text-anchor="end">${num(value)}</text>`;
});
await writeFile(path.join(root, "assets", "stats.svg"), card(330, "GitHub stats", heading("GitHub stats") + statRows.join("\n")));

const barWidth = 300;
let x = 20;
const bar = langs.map((l) => {
  const w = (l.size / langTotal) * barWidth;
  const rect = `<rect x="${x.toFixed(2)}" y="46" width="${w.toFixed(2)}" height="8" fill="${esc(l.color)}"/>`;
  x += w;
  return rect;
});
const legend = langs.map((l, i) => {
  const lx = 20 + Math.floor(i / 3) * 155;
  const y = 82 + (i % 3) * 26;
  return `<circle cx="${lx + 5}" cy="${y - 4}" r="5" fill="${esc(l.color)}"/><text class="s" x="${lx + 17}" y="${y}">${esc(l.name)} ${((l.size / langTotal) * 100).toFixed(1)}%</text>`;
});
await writeFile(
  path.join(root, "assets", "top-langs.svg"),
  card(340, "Most used languages", `${heading("Most used languages")}<clipPath id="b"><rect x="20" y="46" width="${barWidth}" height="8" rx="4"/></clipPath>\n<g clip-path="url(#b)">${bar.join("")}</g>\n${legend.join("\n")}`)
);

const s = streaks(await contributionDays());
const thisYear = s.today.slice(0, 4);
const day = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short", day: "numeric", timeZone: "UTC", ...(iso.startsWith(thisYear) ? {} : { year: "numeric" }),
  });
const range = ({ start, end }) => (start === end ? day(start) : `${day(start)} - ${day(end)}`);
const column = (cx, big, label, sub) =>
  `<g text-anchor="middle"><text x="${cx}" y="80" font-size="28" font-weight="700" fill="#006AFF">${big}</text>` +
  `<text x="${cx}" y="116" font-size="14" fill="#006AFF">${label}</text><text class="s" x="${cx}" y="146">${sub}</text></g>`;
const FLAME = "M9.533.753V.752c.217 2.385 1.463 3.626 2.653 4.81C13.37 6.74 14.498 7.863 14.498 10c0 3.5-3 6-6.5 6S1.5 13.512 1.5 10c0-1.298.536-2.56 1.425-3.286.376-.308.862 0 1.035.454C4.46 8.487 5.581 8.419 6 8c.282-.282.341-.811-.003-1.5C4.34 3.187 7.035.75 8.77.146c.39-.137.726.194.763.607ZM7.998 14.5c2.832 0 5-1.98 5-4.5 0-1.463-.68-2.19-1.879-3.383l-.036-.037c-1.013-1.008-2.3-2.29-2.834-4.434-.322.256-.63.579-.864.953-.432.696-.621 1.58-.046 2.73.473.947.67 2.284-.278 3.232-.61.61-1.545.84-2.403.633a2.79 2.79 0 0 1-1.436-.874A3.198 3.198 0 0 0 3 10c0 2.53 2.164 4.5 4.998 4.5Z";
await writeFile(
  path.join(root, "assets", "streak.svg"),
  card(495, "Contribution streak", [
    column(82, num(s.total), "Total contributions", s.first ? `${day(s.first)} - Present` : "None yet"),
    `<path d="M165 28V170M330 28V170" stroke="#8B949E" stroke-width="1"/>`,
    // The ring is open at the top, where the flame sits
    `<path d="M259 33A40 40 0 1 1 236 33" fill="none" stroke="#006AFF" stroke-width="5"/>`,
    `<path transform="translate(236.5 18) scale(1.375)" d="${FLAME}" fill="#006AFF" fill-rule="evenodd"/>`,
    `<g text-anchor="middle"><text x="247.5" y="81" font-size="28" font-weight="700" fill="#0579C3">${s.current.length}</text>` +
      `<text x="247.5" y="140" font-size="14" font-weight="700" fill="#0579C3">Current streak</text>` +
      `<text class="s" x="247.5" y="164">${s.current.length ? range(s.current) : s.last ? `Last active ${day(s.last)}` : "None yet"}</text></g>`,
    column(413, s.longest.length, "Longest streak", s.longest.length ? range(s.longest) : "None yet"),
  ].join("\n"), 195)
);

console.log(`Streaks: current ${s.current.length}, longest ${s.longest.length}, total ${s.total}.`);
console.log(`Cards written: ${stats.map(([, l, v]) => `${l} ${v}`).join(", ")}; ${langs.map((l) => l.name).join(", ")}.`);

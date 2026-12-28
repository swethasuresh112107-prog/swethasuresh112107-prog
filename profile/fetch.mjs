import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_DIR = path.join(__dirname, "data");
const OUT_PATH = path.join(DATA_DIR, "github.json");

const QUERY = `
  query ProfileStats($login: String!) {
    user(login: $login) {
      login
      name
      avatarUrl(size: 400)
      followers { totalCount }
      pullRequests { totalCount }
      issues { totalCount }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
      repositories(
        first: 100
        ownerAffiliations: OWNER
        isFork: false
        privacy: PUBLIC
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        totalCount
        nodes {
          name
          url
          description
          stargazerCount
          primaryLanguage { name color }
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node { name color }
            }
          }
        }
      }
    }
  }
`;

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

function computeStreaks(days) {
  let longest = { count: 0, start: null, end: null };
  let run = { count: 0, start: null, end: null };

  for (const day of days) {
    if (day.count > 0) {
      if (run.count === 0) run.start = day.date;
      run.end = day.date;
      run.count += 1;
      if (run.count > longest.count) {
        longest = { ...run };
      }
    } else {
      run = { count: 0, start: null, end: null };
    }
  }

  // Current streak: walk backwards from the latest day (allow today to be 0 if yesterday had activity)
  let current = { count: 0, start: null, end: null };
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) idx -= 1;
  if (idx >= 0 && days[idx].count > 0) {
    const endDate = days[idx].date;
    let startDate = endDate;
    let count = 0;
    while (idx >= 0 && days[idx].count > 0) {
      startDate = days[idx].date;
      count += 1;
      idx -= 1;
    }
    current = { count, start: startDate, end: endDate };
  }

  return { current, longest };
}

export function normalizeGraphQLUser(user) {
  const calendar = user.contributionsCollection.contributionCalendar;
  const weeks = calendar.weeks.map((week) =>
    week.contributionDays.map((day) => ({
      date: day.date,
      count: day.contributionCount,
      level: LEVEL_MAP[day.contributionLevel] ?? (day.contributionCount > 0 ? 1 : 0),
    }))
  );
  const days = weeks.flat().sort((a, b) => a.date.localeCompare(b.date));
  const streaks = computeStreaks(days);

  const repos = user.repositories.nodes || [];
  const stars = repos.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

  const langTotals = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = langTotals.get(name) || { name, size: 0, color: edge.node.color || null };
      prev.size += edge.size || 0;
      langTotals.set(name, prev);
    }
  }

  const totalLangSize = Array.from(langTotals.values()).reduce((s, l) => s + l.size, 0);
  const languages = Array.from(langTotals.values())
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      name: l.name,
      size: l.size,
      color: l.color,
      percent: totalLangSize > 0 ? (l.size / totalLangSize) * 100 : 0,
    }));

  const commits =
    (user.contributionsCollection.totalCommitContributions || 0) +
    (user.contributionsCollection.restrictedContributionsCount || 0);

  return {
    fetchedAt: new Date().toISOString(),
    sample: false,
    user: {
      login: user.login,
      name: user.name,
      avatarUrl: user.avatarUrl,
      followers: user.followers?.totalCount || 0,
    },
    stats: {
      commits,
      prs: user.pullRequests?.totalCount ?? user.contributionsCollection.totalPullRequestContributions ?? 0,
      issues: user.issues?.totalCount ?? user.contributionsCollection.totalIssueContributions ?? 0,
      stars,
      repos: user.repositories.totalCount || repos.length,
      followers: user.followers?.totalCount || 0,
    },
    languages,
    calendar: {
      total: calendar.totalContributions || 0,
      weeks,
      streaks,
    },
    repos: repos.map((r) => ({
      name: r.name,
      url: r.url,
      description: r.description,
      stars: r.stargazerCount || 0,
      language: r.primaryLanguage?.name || null,
    })),
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log("No GITHUB_TOKEN found; skipping fetch. Renderer will use existing data or sample data.");
    return;
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const login = config.username;
  if (!login) {
    console.error("Missing username in profile/config.json");
    process.exit(1);
  }

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": `${login}-profile-cards`,
    },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL request failed (${res.status}): ${text}`);
  }

  const payload = await res.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" not found.`);
  }

  const data = normalizeGraphQLUser(user);
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(data, null, 2) + "\n", "utf8");
  console.log(`Saved GitHub data for @${login} to profile/data/github.json`);
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

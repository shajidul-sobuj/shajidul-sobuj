// Reads public GitHub data for the profile cards and saves it to profile/data/github.json.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('No GITHUB_TOKEN set: skipping the fetch. Cards will use sample data unless profile/data/github.json exists.');
  process.exit(0);
}

const { username } = JSON.parse(await readFile(new URL('config.json', import.meta.url), 'utf8'));

async function query(text, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
    body: JSON.stringify({ query: text, variables }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`GitHub API answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const { data, errors } = await res.json();
  if (errors?.length) throw new Error(`GitHub API error: ${errors.map((e) => e.message).join('; ')}`);
  if (!data.user) throw new Error(`GitHub user "${username}" not found`);
  return data.user;
}

const user = await query(
  `query ($login: String!) {
    user(login: $login) {
      followers { totalCount }
      pullRequests { totalCount }
      issues { totalCount }
      contributionsCollection {
        contributionYears
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
    }
  }`,
  { login: username },
);

// GitHub only counts commits one year at a time, so add the years up.
let commits = 0;
for (const year of user.contributionsCollection.contributionYears) {
  const { contributionsCollection } = await query(
    `query ($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) { contributionsCollection(from: $from, to: $to) { totalCommitContributions } }
    }`,
    { login: username, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` },
  );
  commits += contributionsCollection.totalCommitContributions;
}

const repos = [];
for (let after = null, more = true; more; ) {
  const { repositories } = await query(
    `query ($login: String!, $after: String) {
      user(login: $login) {
        repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC) {
          pageInfo { hasNextPage endCursor }
          nodes {
            name isFork stargazerCount
            languages(first: 30) { edges { size node { name color } } }
          }
        }
      }
    }`,
    { login: username, after },
  );
  repos.push(...repositories.nodes);
  more = repositories.pageInfo.hasNextPage;
  after = repositories.pageInfo.endCursor;
}

// Leave out forks and the profile repo itself, so the card scripts don't count as project code.
const projects = repos.filter((r) => !r.isFork && r.name.toLowerCase() !== username.toLowerCase());
const languages = new Map();
for (const { node, size } of projects.flatMap((r) => r.languages.edges)) {
  const entry = languages.get(node.name) ?? { name: node.name, color: node.color, size: 0 };
  entry.size += size;
  languages.set(node.name, entry);
}

const calendar = user.contributionsCollection.contributionCalendar;
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
const data = {
  stats: {
    commits,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars: repos.reduce((sum, r) => sum + r.stargazerCount, 0),
    repos: repos.length,
  },
  followers: user.followers.totalCount,
  languages: [...languages.values()].sort((a, b) => b.size - a.size),
  calendar: {
    total: calendar.totalContributions,
    days: calendar.weeks.flatMap((w) =>
      w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: levels.indexOf(d.contributionLevel) })),
    ),
  },
};

await mkdir(new URL('data/', import.meta.url), { recursive: true });
await writeFile(new URL('data/github.json', import.meta.url), JSON.stringify(data, null, 2));
console.log(`Saved data for ${username}: ${calendar.totalContributions} contributions this year, ${commits} commits, ${repos.length} repos.`);

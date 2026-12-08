#!/usr/bin/env node
// Picks today's topic and a fitting Lemo-Opuscar style from the interest profile.
//
//   node generator/pick.mjs <profile.json> <history.json> [YYYY-MM-DD]
//
// profile.json: { tops: [ids], subs: [ids], leaves: [ids] }   (doc "profile/main" of the app's db)
// history.json: [ { date, leaf, sub, top, style, reaction } ] (the docs of the "drops" collection)
// Prints one JSON object: { date, top, sub, leaf, labels, style, styleName, styleCandidates }.
// Deterministic per date: the same inputs on the same day give the same pick.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const taxonomy = JSON.parse(readFileSync(join(here, "../app/taxonomy.json"), "utf8"));
const styles = JSON.parse(readFileSync(join(here, "styles.json"), "utf8"));

const [profilePath, historyPath, dateArg] = process.argv.slice(2);
if (!profilePath) {
  console.error("usage: pick.mjs <profile.json> [history.json] [YYYY-MM-DD]");
  process.exit(2);
}
const profile = JSON.parse(readFileSync(profilePath, "utf8"));
const history = historyPath ? JSON.parse(readFileSync(historyPath, "utf8")) : [];
const date = dateArg || new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

// Seeded random (mulberry32 over a hash of the date).
let seed = 2166136261;
for (const c of date) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
seed = Math.imul(seed ^ (seed >>> 16), 2246822507) >>> 0;
const rand = () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const has = (list, id) => (list || []).includes(id);
const past = [...history].filter((h) => h.date < date).sort((a, b) => (a.date < b.date ? 1 : -1));

// How each sub fared: liked drops pull it up, disliked ones push it down.
const subMood = {};
for (const h of past) {
  if (!h.sub || !h.reaction) continue;
  subMood[h.sub] = (subMood[h.sub] || 1) * (h.reaction === "like" ? 1.4 : 0.6);
}

// Candidate leaves with weights.
const candidates = [];
for (const top of taxonomy) {
  const topChosen = has(profile.tops, top.id);
  const subsChosenHere = top.subs.filter((s) => has(profile.subs, s.id));
  for (const sub of top.subs) {
    const subChosen = has(profile.subs, sub.id);
    const leavesChosenHere = sub.leaves.filter((l) => has(profile.leaves, l.id));
    for (const leaf of sub.leaves) {
      let w = 0;
      if (has(profile.leaves, leaf.id)) w = 3;
      else if (subChosen && leavesChosenHere.length === 0) w = 1.5;
      else if (subChosen) w = 0.3; // a little surprise inside a chosen sub
      else if (topChosen && subsChosenHere.length === 0) w = 1;
      if (!w) continue;
      w *= subMood[sub.id] || 1;
      candidates.push({ top, sub, leaf, w });
    }
  }
}
if (!candidates.length) {
  console.error("profile selects no topics");
  process.exit(1);
}

// Avoid repeating a leaf from the last 14 drops, and the same sub as yesterday, while anything else is left.
const recentLeaves = new Set(past.slice(0, 14).map((h) => h.leaf));
const lastSub = past[0]?.sub;
let pool = candidates.filter((c) => !recentLeaves.has(c.leaf.id) && c.sub.id !== lastSub);
if (!pool.length) pool = candidates.filter((c) => c.sub.id !== lastSub);
if (!pool.length) pool = candidates;

const total = pool.reduce((s, c) => s + c.w, 0);
let r = rand() * total;
const pick = pool.find((c) => (r -= c.w) < 0) || pool[pool.length - 1];

// Style: the sub's fitting styles, skipping ones used in the last 5 drops.
const recentStyles = new Set(past.slice(0, 5).map((h) => h.style));
let stylePool = pick.sub.styles.filter((s) => !recentStyles.has(s));
if (!stylePool.length) stylePool = pick.sub.styles;
const style = stylePool[Math.floor(rand() * stylePool.length)];
const styleInfo = styles.find((s) => s.slug === style);

console.log(
  JSON.stringify(
    {
      date,
      top: pick.top.id,
      sub: pick.sub.id,
      leaf: pick.leaf.id,
      labels: { top: pick.top.name, sub: pick.sub.name, leaf: pick.leaf.name },
      style,
      styleName: styleInfo?.name || style,
      styleCandidates: pick.sub.styles,
    },
    null,
    2,
  ),
);

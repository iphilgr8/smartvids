#!/usr/bin/env node
// Picks today's rubric and topic for the Funke Shorts channel.
//   node channel/pick.mjs <history.json> [YYYY-MM-DD]
// history.json: [{ date, rubric, topic, title }] (the "shorts" collection of the Funke app db), may be [].
// Prints { date, weekday, rubric, rubricName, color, style, topic, recentTitles }.
import { readFileSync } from "node:fs";
const cfg = JSON.parse(readFileSync(new URL("./rubrics.json", import.meta.url), "utf8"));
const [histPath, dateArg] = process.argv.slice(2);
const history = histPath ? JSON.parse(readFileSync(histPath, "utf8")) : [];
const date = dateArg || new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" });
const weekday = new Date(date + "T12:00:00Z").getUTCDay();
const day = cfg.days[String(weekday)];
const mine = history.filter((h) => h.rubric === day.id && h.date < date).sort((a, b) => (a.date < b.date ? 1 : -1));
// Rotate through the pool: take the topic used longest ago (never used first, in pool order).
const lastUse = (t) => mine.find((h) => h.topic === t)?.date || "";
const topic = [...day.pool].sort((a, b) => (lastUse(a) < lastUse(b) ? -1 : lastUse(a) > lastUse(b) ? 1 : 0))[0];
console.log(JSON.stringify({ date, weekday, rubric: day.id, rubricName: day.name, color: day.color, style: day.style,
  rule: day.rule || null, topic, recentTitles: mine.slice(0, 30).map((h) => h.title) }, null, 1));

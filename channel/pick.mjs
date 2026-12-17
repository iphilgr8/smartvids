#!/usr/bin/env node
// Picks today's rubric and topic for the Funke Shorts channel.
//   node channel/pick.mjs <history.json> [YYYY-MM-DD]
// history.json: [{ date, rubric, topic, title }] (the "shorts" collection of the Funke app db), may be [].
// Prints { date, weekday, rubric, rubricName, color, style, topic, recentTitles,
//          papers: { from, freshFrom, to, searches, newsDomains, paperDomains, usedPapers } }.
// Since 2026-12-14 the proposals come from fresh papers (see "papers" in rubrics.json); topic/pool are only a fallback.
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
const P = cfg.papers || { freshDays: 21, maxDays: 60, newsDomains: [], paperDomains: [] };
const minus = (n) => new Date(Date.parse(date + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10);
const month = new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const papers = { to: minus(1), freshFrom: minus(P.freshDays + 1), from: minus(P.maxDays + 1),
  searches: (day.paperSearches || [day.name]).map((q) => `${q} ${month}`),
  newsDomains: P.newsDomains, paperDomains: P.paperDomains,
  usedPapers: history.filter((h) => h.paper).map((h) => h.paper.doi || h.paper.url),
  // Since 2026-12-17 (Philipp): landmark studies that got the most attention, need not be brand-new.
  landmarkFrom: minus((P.landmarkYears || 5) * 365),
  landmarkSearches: (day.paperSearches || [day.name]).map((q) => q.replace(/\b(new )?(study|studies|research|paper)\b/gi, "").replace(/\s+/g, " ").trim())
    .flatMap((q) => [`${q} landmark study viral`, `most talked about ${q} study`]) };
console.log(JSON.stringify({ date, weekday, rubric: day.id, rubricName: day.name, color: day.color, style: day.style,
  rule: day.rule || null, topic, recentTitles: mine.slice(0, 30).map((h) => h.title), papers }, null, 1));

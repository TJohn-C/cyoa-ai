// utils/storyLoader.js
// Loads story trees and narrator personalities from disk.
// Stories may be written in either of two shapes:
//   nested: { "title": "...", "start": "intro", "nodes": { "intro": {...} } }
//   flat:   { "intro": {...}, "footprints": {...} }
// Both are normalized to { id, title, start, nodes }.
const fs = require("fs");
const path = require("path");

const STORIES_DIR = path.join(__dirname, "..", "stories");
const PERSONALITIES_DIR = path.join(__dirname, "..", "ai-personalities");

// Only allow simple file names so a request can't read outside the folder.
function safeName(name) {
  if (!/^[a-z0-9_-]+$/i.test(name || "")) {
    throw Object.assign(new Error(`Invalid name: ${name}`), { status: 400 });
  }
  return name;
}

function readJson(dir, name) {
  const filePath = path.join(dir, `${safeName(name)}.json`);
  if (!fs.existsSync(filePath)) {
    throw Object.assign(new Error(`Not found: ${name}`), { status: 404 });
  }
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function listJson(dir) {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(/\.json$/, ""));
}

function loadStory(storyName) {
  const raw = readJson(STORIES_DIR, storyName);
  const nodes = raw.nodes && typeof raw.nodes === "object" ? raw.nodes : raw;
  const start = raw.start || (nodes.intro ? "intro" : Object.keys(nodes)[0]);
  return { id: storyName, title: raw.title || storyName, start, nodes };
}

function getNode(story, nodeId) {
  const node = story.nodes[nodeId];
  if (!node || typeof node !== "object" || !node.text) return null;
  return { id: nodeId, text: node.text, choices: node.choices || [] };
}

function listStories() {
  return listJson(STORIES_DIR).map((id) => {
    const s = loadStory(id);
    return { id, title: s.title };
  });
}

function loadPersonality(name) {
  return readJson(PERSONALITIES_DIR, name);
}

function listPersonalities() {
  return listJson(PERSONALITIES_DIR).map((id) => {
    const p = loadPersonality(id);
    return { id, name: p.name || id };
  });
}

module.exports = {
  loadStory,
  getNode,
  listStories,
  loadPersonality,
  listPersonalities,
};

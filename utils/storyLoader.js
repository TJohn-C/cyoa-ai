// utils/storyLoader.js
const fs = require("fs");
const path = require("path");

function loadStory(storyName) {
  const filePath = path.join(process.cwd(), "stories", `${storyName}.json`);
  const data = fs.readFileSync(filePath, "utf8");
  return JSON.parse(data);
}

function getNode(story, nodeId) {
  return story[nodeId];
}

module.exports = { loadStory, getNode };

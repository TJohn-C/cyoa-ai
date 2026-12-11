// server.js
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const {
  loadStory,
  getNode,
  listStories,
  loadPersonality,
  listPersonalities,
} = require("./utils/storyLoader.js");
const { takeTurn, callGemini } = require("./utils/gameMaster.js");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const PORT = process.env.PORT || 3000;

console.log("Gemini key loaded:", process.env.GEMINI_API_KEY ? "yes" : "NO (set GEMINI_API_KEY in .env)");

function sendError(res, err) {
  const status = err.status || 500;
  if (status >= 500) console.error(err.response?.data || err.message);
  res.status(status).json({ error: err.message || "Server error" });
}

// What's available to play.
app.get("/api/stories", (req, res) => {
  try {
    res.json({ stories: listStories(), personalities: listPersonalities() });
  } catch (err) {
    sendError(res, err);
  }
});

// Read a single authored scene.
app.get("/api/story/:storyName/:nodeId", (req, res) => {
  try {
    const story = loadStory(req.params.storyName);
    const node = getNode(story, req.params.nodeId);
    if (!node) return res.status(404).json({ error: "Node not found" });
    res.json(node);
  } catch (err) {
    sendError(res, err);
  }
});

// One turn of play with the game master.
// Body: { story, personality, nodeId, choice?: {text, next}, action?: string, history?: [] }
app.post("/api/turn", async (req, res) => {
  try {
    const { story: storyId, personality: personalityId = "grim", nodeId, choice, action, history } = req.body || {};
    if (!storyId) return res.status(400).json({ error: "Missing story" });
    const story = loadStory(storyId);
    const personality = loadPersonality(personalityId);
    const turn = await takeTurn({
      story,
      personality,
      nodeId,
      choice,
      action: typeof action === "string" ? action.trim().slice(0, 500) : undefined,
      history: Array.isArray(history) ? history : [],
    });
    res.json(turn);
  } catch (err) {
    sendError(res, err);
  }
});

// Raw prompt passthrough, kept from the original version for quick testing.
app.post("/api/ask", async (req, res) => {
  const { prompt } = req.body || {};
  if (!prompt) return res.status(400).json({ error: "Missing prompt" });
  try {
    res.json({ reply: (await callGemini(prompt)) || "No response from Gemini" });
  } catch (err) {
    sendError(res, err);
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

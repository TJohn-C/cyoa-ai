// utils/gameMaster.js
// The game master loop. Authored scenes are served as written.
// When the player goes off the map (types their own action, or picks a choice
// whose scene hasn't been written yet), Gemini improvises the next beat using
// the story, the current scene, the recent history and the narrator personality.
const axios = require("axios");
const { getNode } = require("./storyLoader");

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_BASE =
  process.env.GEMINI_BASE_URL ||
  "https://generativelanguage.googleapis.com/v1beta/models";

const MAX_HISTORY = 12;

function buildPrompt({ story, personality, scene, action, history }) {
  const authoredIds = Object.keys(story.nodes).filter((id) =>
    getNode(story, id)
  );
  const outline = authoredIds
    .map((id) => `- ${id}: ${getNode(story, id).text}`)
    .join("\n");
  const recent = (history || [])
    .slice(-MAX_HISTORY)
    .map((h) => `${h.role === "player" ? "PLAYER" : "NARRATOR"}: ${h.text}`)
    .join("\n");

  return `You are the game master for an interactive choose-your-own-adventure story.

STORY: ${story.title}

NARRATOR PERSONALITY: ${personality.name}
Tone: ${personality.tone || "neutral"}
Style rules: ${personality.style_instructions || "Keep replies under 150 words."}

AUTHORED SCENES (canon; stay consistent with these and steer back toward them when it fits):
${outline}

CURRENT SCENE: ${scene ? `${scene.id}: ${scene.text}` : "(none)"}

RECENT HISTORY:
${recent || "(start of game)"}

THE PLAYER'S ACTION: ${action}

Narrate what happens next as a result of the player's action. Fit the player into the story; do not refuse reasonable actions, but the world can push back. Then offer 2 or 3 short choices. A choice may set "next" to one of these authored scene ids if it leads naturally back into that scene: ${authoredIds.join(", ")}. Otherwise leave "next" out.

Reply with JSON only, in this shape:
{"narration": "...", "choices": [{"text": "...", "next": "optional_scene_id"}]}`;
}

async function callGemini(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw Object.assign(
      new Error("GEMINI_API_KEY is not set. Add it to a .env file."),
      { status: 500 }
    );
  }
  const res = await axios.post(
    `${GEMINI_BASE}/${GEMINI_MODEL}:generateContent`,
    {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
    },
    { headers: { "x-goog-api-key": key }, timeout: 30000 }
  );
  return res.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

function parseReply(text, story) {
  let data;
  try {
    data = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    // Model ignored the JSON instruction; keep the prose and offer nothing.
    return { narration: text.trim() || "The world goes quiet.", choices: [] };
  }
  const choices = Array.isArray(data.choices) ? data.choices : [];
  return {
    narration: String(data.narration || "").trim() || "The world goes quiet.",
    choices: choices.slice(0, 4).map((c) => {
      const out = { text: String(c.text || c).trim() };
      // Only keep links that point at scenes that actually exist.
      if (c.next && getNode(story, c.next)) out.next = c.next;
      return out;
    }),
  };
}

// One turn of play.
//   nodeId: scene the player is in (null at the start)
//   choice: { text, next } if they clicked a choice
//   action: free text if they typed their own move
async function takeTurn({ story, personality, nodeId, choice, action, history }) {
  // Start of game: serve the opening scene.
  if (!nodeId && !choice && !action) {
    const start = getNode(story, story.start);
    return { source: "authored", nodeId: start.id, narration: start.text, choices: start.choices };
  }

  // Clicked a choice that leads to a written scene: serve it as authored.
  if (choice && choice.next) {
    const next = getNode(story, choice.next);
    if (next) {
      return { source: "authored", nodeId: next.id, narration: next.text, choices: next.choices };
    }
  }

  // Off the map: unwritten scene or free-text action. The GM improvises.
  const scene = nodeId ? getNode(story, nodeId) : null;
  const prompt = buildPrompt({
    story,
    personality,
    scene,
    action: choice ? choice.text : action,
    history,
  });
  const reply = parseReply(await callGemini(prompt), story);
  // Stay "in" the last authored scene so the GM keeps its bearings.
  return { source: "improvised", nodeId: scene ? scene.id : story.start, ...reply };
}

module.exports = { takeTurn, callGemini, buildPrompt, parseReply };

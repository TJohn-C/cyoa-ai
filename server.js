// server.js
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const fs = require('fs');
const { loadStory, getNode } = require('./utils/storyLoader.js');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

const PORT = 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent';

// Confirm the key is loaded
console.log("Gemini Key Loaded:", GEMINI_API_KEY ? "✅ Yes" : "❌ No");

// Ask route
app.post('/api/ask', async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) return res.status(400).json({ error: 'Missing prompt' });

  try {
    const response = await axios.post(
      `${GEMINI_URL}?key=${GEMINI_API_KEY}`,
      { contents: [{ parts: [{ text: prompt }] }] }
    );

    const text =
      response.data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'No response from Gemini';

    res.json({ reply: text });
  } catch (err) {
    console.error('Gemini API error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to reach Gemini API' });
  }
});

// Story node route
app.get('/api/story/:storyName/:nodeId', (req, res) => {
  try {
    const { storyName, nodeId } = req.params;
    const story = loadStory(storyName);
    const node = getNode(story, nodeId);
    if (!node) return res.status(404).json({ error: 'Node not found' });
    res.json(node);
  } catch (err) {
    console.error('Story load error:', err);
    res.status(500).json({ error: 'Failed to load story' });
  }
});

// Only one app.listen, always at the bottom
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});

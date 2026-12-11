# cyoa-ai

An AI game master for choose-your-own-adventure stories. Authored scenes in `stories/` are played as written. When the player types their own action, or picks a path whose scene hasn't been written yet, Gemini improvises the next beat in the voice of the chosen narrator (`ai-personalities/`), keeps it consistent with the authored scenes, and steers back toward them when it fits. Improvised passages show with a purple bar on the left.

## Run it

```
npm install
echo "GEMINI_API_KEY=your-key-here" > .env
npm start
```

Then open http://localhost:3000, pick a story and narrator, and press Start.

## Adding content

- **Stories**: drop a JSON file in `stories/`. Either `{ "title", "start", "nodes": { id: { text, choices } } }` or a flat `{ id: { text, choices } }` map. Each choice is `{ "text", "next" }`. A `next` that doesn't exist yet is fine; the game master improvises it.
- **Narrators**: drop a JSON file in `ai-personalities/` with `name`, `tone` and `style_instructions`.

## Settings (.env)

- `GEMINI_API_KEY` (required)
- `GEMINI_MODEL` (default `gemini-2.5-flash`)
- `PORT` (default 3000)

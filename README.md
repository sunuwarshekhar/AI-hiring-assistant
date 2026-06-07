# AI Hiring Assistant

Paste a resume and job description, get a structured match score and hiring recommendation.

Built with Next.js and a LangGraph workflow that parses both documents, scores the fit, and skips the improvement step when the match is already strong.

## Stack

- Next.js 15, React, TypeScript, Tailwind
- LangGraph for the analysis pipeline
- Groq (Llama 3.3 70B), Gemini, or Ollama locally
- Zod for validating LLM output

## Run locally

```bash
pnpm install
cp .env.example .env.local
```

Add a Groq API key from [console.groq.com/keys](https://console.groq.com/keys):

```env
LLM_PROVIDER=groq
GROQ_API_KEY=your_key_here
GROQ_MODEL=llama-3.3-70b-versatile
```

For faster responses on the free tier (lower quality), use `GROQ_MODEL=llama-3.1-8b-instant` instead.

Then:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Other providers

Gemini:

```env
LLM_PROVIDER=gemini
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.0-flash
```

Ollama (local, no API key):

```env
LLM_PROVIDER=ollama
OLLAMA_MODEL=llama3.1:8b
```

Run `ollama pull llama3.1:8b` before analyzing.

## How it works

One analysis runs several LLM steps in sequence:

1. Parse resume into structured JSON
2. Parse job description
3. Compute match scores (overall, skills, experience, education)
4. If the score is in the middle range, suggest improvements
5. Generate a final report (`strong_hire`, `hire`, `maybe`, `no_hire`)

The graph lives in `lib/agents/graph.ts`. Individual steps call shared tools under `app/api/tools/`.

## Deploy

Works on Vercel. Set `LLM_PROVIDER=groq`, `GROQ_API_KEY`, and `GROQ_MODEL=llama-3.3-70b-versatile` in project environment variables.

## Project layout

```
app/           UI and API routes
lib/agents/    LangGraph workflow
lib/llm/       Groq, Gemini, Ollama providers
app/api/tools/ Parse, score, report helpers
types/         Shared schemas
```

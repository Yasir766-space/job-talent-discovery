# Job Talent Discovery — AI Interview Prototype

## What's included
- `index.html`: responsive website and job-seeker conversation UI.
- `netlify/functions/interview.mjs`: secure server-side connection to the OpenAI Responses API.
- `netlify.toml`: Netlify build and function configuration.

## Required setup
1. Deploy this project to Netlify using a method that builds/deploys Netlify Functions (Git integration or Netlify CLI). A static-only drag-and-drop deploy of `index.html` will not activate the function.
2. In Netlify: Site configuration → Environment variables, add:
   - Key: `OPENAI_API_KEY`
   - Value: your OpenAI API key
   Make it available to Functions. Never put the key in `index.html`, a public repository, or a chat message.
3. Trigger a new deploy after adding the variable.
4. Test the Job Seeker flow.

## Important
- The AI interview is active only after a successful function deploy and valid API key with API access and billing.
- This prototype does not yet save candidate records to a database, provide employer-side AI analysis, or perform candidate matching.
- The API function uses `store: false` and sends the conversation history with each turn. The browser currently keeps that history only for the open page session.
- Do not use real sensitive personal data in this early test.

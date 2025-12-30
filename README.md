# Notion → Prototype Automation

Transform ideas in Notion into functional HTML prototypes automatically. Add an idea to your database, and the system generates a PRD and prototype using AI.

Built with [Workflow DevKit](https://useworkflow.dev/).


## Vibe Code Alert
99% vibe coded with Opus 4.5 / Conductor. Code is for reference only.

## Setup

1. **Install**
   ```bash
   pnpm install
   cp .env.example .env.local
   ```

2. **Configure `.env.local`**
   - `NOTION_API_KEY` – From [Notion Integrations](https://www.notion.so/my-integrations)
   - `IDEAS_DATABASE_ID` – Your Notion database ID
   - `NOTION_WEBHOOK_SECRET` – Webhook signing secret
   - `BLOB_READ_WRITE_TOKEN` – Vercel Blob token
   - AI key: `OPENAI_API_KEY`, `GEMINI_API_KEY`, or `ANTHROPIC_API_KEY`

3. **Set up Notion database** (run `pnpm update-schema` to auto-add properties)

4. **Connect webhook** at `https://your-domain.com/api/webhook`

5. **Deploy** with `vercel` or use `pnpm dev` locally

## Usage

Check "Auto-Generate" on any idea in your database. The workflow handles everything and sets status to "Ready for Review" when done.

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start dev server |
| `pnpm update-schema` | Add missing Notion properties |
| `pnpm create-test-page` | Create a test idea |
| `pnpm tunnel` | Expose locally for webhooks |

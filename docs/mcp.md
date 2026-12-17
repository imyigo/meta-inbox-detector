# MCP server

You need [Node.js](https://nodejs.org) 20.11 or newer.

```bash
cd server
npm install
node server.mjs
```

1. On the extension's settings page tick **Connect to the server** and save. The status changes to "Waiting for approval".
2. Check that the pairing code on the page matches the one the server prints, then approve it in a second terminal:

   ```bash
   node server.mjs approve CODE
   ```

3. Print the token your MCP client needs. Treat it like a password:

   ```bash
   node server.mjs token
   ```

4. Add the server to your client. For Claude Code:

   ```bash
   claude mcp add --transport http meta-inbox-detector http://127.0.0.1:17435/mcp --header "Authorization: Bearer TOKEN"
   ```

## Tools

| Tool | What it returns |
|---|---|
| `list_inboxes` | The inboxes enabled in the extension |
| `list_conversations` | Newest conversations of an inbox, without opening them |
| `list_comment_posts` | Posts ordered by last comment activity |
| `read_comments` | Visible comments of one post |

All tools are read-only.

## Settings

The server keeps `config.json` in `~/.meta-inbox-detector` (change it with `META_INBOX_DETECTOR_HOME`). `port` and `hosts` can be edited there. Keep `hosts` at `127.0.0.1` unless Chrome runs in a container on the same machine: the connection is not encrypted, so never open it to the internet.

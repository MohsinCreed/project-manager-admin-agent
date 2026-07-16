import { Langfuse } from "langfuse";

// Triple-state: undefined = not yet resolved, null = resolved but keys absent, Langfuse = active client.
// Checked once on first call; avoids re-reading env vars per request.
let _client: Langfuse | null | undefined = undefined;

export function getLangfuse(): Langfuse | null {
  if (_client !== undefined) return _client;
  const publicKey = process.env.LANGFUSE_PUBLIC_KEY;
  const secretKey = process.env.LANGFUSE_SECRET_KEY;
  if (!publicKey || !secretKey) {
    _client = null;
    return null;
  }
  _client = new Langfuse({
    publicKey,
    secretKey,
    baseUrl: process.env.LANGFUSE_BASE_URL ?? "https://cloud.langfuse.com",
    sdkIntegration: "project-manager-admin",
  });
  return _client;
}

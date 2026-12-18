/**
 * Environment for the Claude Code subprocess the Agent SDK starts. The SDK replaces (does not merge)
 * the child environment, so we build it explicitly:
 * - drop every variable that could switch billing to an API key or another provider;
 * - drop variables of an enclosing Claude Code session (when else. itself is started from one);
 * - keep the two documented ways to point at a subscription login: CLAUDE_CONFIG_DIR and CLAUDE_CODE_OAUTH_TOKEN.
 */
const KEEP = new Set(['CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_OAUTH_TOKEN']);
const DROP = /^(ANTHROPIC_|CLAUDE|AWS_BEARER_TOKEN_BEDROCK$|OPENAI_)/i;

export function agentEnv(source: NodeJS.ProcessEnv): Record<string, string | undefined> {
   const env: Record<string, string | undefined> = {};
   for (const [k, v] of Object.entries(source)) {
      if (v === undefined) continue;
      if (DROP.test(k) && !KEEP.has(k.toUpperCase())) continue;
      env[k] = v;
   }
   return env;
}

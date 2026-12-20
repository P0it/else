import { createSdkMcpServer, query, tool, type HookCallback, type PreToolUseHookInput } from '@anthropic-ai/claude-agent-sdk';
import { agentEnv } from './env';
import { decideToolCall, MCP_SERVER, qualified, type RiskTier } from './policy';
import type { AgentRunner, AgentRunResult } from './types';

/** Thrown when the run would not be billed to the subscription. The run is stopped before the first model turn completes. */
export class BillingGuardError extends Error {}

/**
 * Real runner: Claude Agent SDK on the logged-in Claude subscription.
 * - Every built-in tool is removed (`tools: []`): no shell, files or web. Only else. MCP tools exist.
 * - No user/project settings are loaded (`settingSources: []`), so local hooks/plugins do not leak in.
 * - A PreToolUse hook applies the risk policy to every call; anything that still reaches the permission
 *   callback is denied (there is no person at the terminal).
 * - The child environment has no API keys; if the SDK still reports an API key source, the run is aborted.
 */
export function createSdkRunner(sourceEnv: NodeJS.ProcessEnv = process.env): AgentRunner {
   return async ({ agent, prompt, tools, signal, log }) => {
      const tiers = new Map<string, RiskTier>(tools.map((t) => [qualified(t.name), t.tier]));
      const server = createSdkMcpServer({
         name: MCP_SERVER,
         version: '1.0.0',
         tools: tools.map((t) =>
            tool(t.name, t.description, t.input, async (args) => {
               try {
                  return { content: [{ type: 'text' as const, text: await t.handler(args as Record<string, unknown>) }] };
               } catch (e) {
                  return { content: [{ type: 'text' as const, text: `오류: ${(e as Error).message}` }], isError: true };
               }
            })
         ),
      });

      const policyHook: HookCallback = async (input) => {
         const name = (input as PreToolUseHookInput).tool_name;
         const decision = decideToolCall(name, tiers, agent.allowedTiers);
         if (decision.allow) return {};
         log('warn', `도구 거부: ${decision.reason}`);
         return { hookSpecificOutput: { hookEventName: 'PreToolUse' as const, permissionDecision: 'deny' as const, permissionDecisionReason: decision.reason } };
      };

      const abortController = new AbortController();
      const onAbort = () => abortController.abort();
      signal.addEventListener('abort', onAbort, { once: true });

      const out: AgentRunResult = { model: null, authSource: null, costUsd: null, usage: null, turns: null, finalText: '' };
      try {
         const q = query({
            prompt,
            options: {
               systemPrompt: agent.systemPrompt,
               tools: [],
               settingSources: [],
               mcpServers: { [MCP_SERVER]: server },
               allowedTools: [...tiers.keys()],
               maxTurns: agent.maxTurns,
               // Only the else. MCP server: no project/user/plugin MCP servers and no claude.ai connectors.
               // Without this, connectors that finish connecting mid-run add their tool schemas to every turn
               // (measured: ~400k context tokens per turn instead of a few thousand).
               strictMcpConfig: true,
               env: { ...agentEnv(sourceEnv), ENABLE_CLAUDEAI_MCP_SERVERS: 'false' },
               abortController,
               hooks: { PreToolUse: [{ hooks: [policyHook] }] },
               canUseTool: async (toolName) => ({ behavior: 'deny', message: `확인할 사람이 없는 실행입니다: ${toolName}` }),
            },
         });
         for await (const m of q) {
            if (m.type === 'system' && m.subtype === 'init') {
               out.model = m.model ?? null;
               out.authSource = m.apiKeySource ?? null;
               log('info', `에이전트 시작 — 모델 ${out.model ?? '알 수 없음'}, 인증 ${out.authSource === 'none' ? '구독' : out.authSource}`);
               if (out.authSource !== 'none') {
                  abortController.abort();
                  throw new BillingGuardError(`구독이 아닌 인증(${out.authSource})으로 실행되려 해서 중단했습니다. API 키 과금은 허용하지 않습니다.`);
               }
            } else if (m.type === 'result') {
               out.costUsd = m.total_cost_usd ?? null;
               out.usage = m.usage ?? null;
               out.turns = m.num_turns ?? null;
               const u = m.usage as { input_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number; output_tokens?: number } | undefined;
               if (u) {
                  const ctx = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
                  log('info', `토큰 — 입력 합계 ${ctx.toLocaleString('en-US')} (턴 ${out.turns ?? '?'}회), 출력 ${(u.output_tokens ?? 0).toLocaleString('en-US')}`);
               }
               if (m.subtype === 'success' && !m.is_error) out.finalText = m.result ?? '';
               else throw new Error(m.subtype === 'error_max_turns' ? `턴 한도(${agent.maxTurns})에 도달했습니다` : `에이전트 실행 실패 (${m.subtype})`);
            }
         }
         return out;
      } catch (e) {
         if (e instanceof BillingGuardError) throw e;
         const msg = (e as Error).message ?? String(e);
         if (/authenticate|auth login|logged out|not logged in/i.test(msg)) {
            throw new Error(`Claude 구독 로그인이 필요합니다. 터미널에서 \`claude auth login\`을 실행하세요. (${msg.slice(0, 300)})`);
         }
         throw e;
      } finally {
         signal.removeEventListener('abort', onAbort);
      }
   };
}

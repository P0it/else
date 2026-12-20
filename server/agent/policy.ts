/**
 * Tool risk tiers. Every agent tool declares one; this module is the single place that decides
 * whether a tier may run without a person. Each agent lists the tiers it may use without a person
 * (`AgentDefinition.allowedTiers`); write/paid/external are never auto-allowed.
 *
 * - read:     reads else. data
 * - browse:   reads public web data through a free source (sends only a search term or a public URL out)
 * - propose:  records a proposal for the owner to review; changes nothing else
 * - write:    changes project data (not given to agents in M4a; the server applies approved proposals)
 * - paid:     may incur cost (generation APIs) — needs explicit approval per call
 * - external: sends data outside the machine (upload, publish) — needs explicit approval per call
 */
export type RiskTier = 'read' | 'browse' | 'propose' | 'write' | 'paid' | 'external';

export const AUTO_ALLOWED: readonly RiskTier[] = ['read', 'propose'];
/** Tiers no agent definition can allow on its own. */
const NEVER_AUTO: readonly RiskTier[] = ['write', 'paid', 'external'];

export type PolicyDecision = { allow: true } | { allow: false; reason: string };

/** `tiers` maps fully-qualified tool names (mcp__else__x) to their declared tier. Unknown tools are denied. */
export function decideToolCall(toolName: string, tiers: ReadonlyMap<string, RiskTier>, allowed: readonly RiskTier[] = AUTO_ALLOWED): PolicyDecision {
   const tier = tiers.get(toolName);
   if (!tier) return { allow: false, reason: `허용되지 않은 도구입니다: ${toolName}` };
   if (NEVER_AUTO.includes(tier) || !allowed.includes(tier)) return { allow: false, reason: `${tier} 등급 도구는 승인 없이 실행할 수 없습니다: ${toolName}` };
   return { allow: true };
}

export const MCP_SERVER = 'else';
export const qualified = (name: string) => `mcp__${MCP_SERVER}__${name}`;

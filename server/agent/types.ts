import type { z } from 'zod';
import type { RiskTier } from './policy';

/** A tool an agent may call. Handlers are plain functions so tests can call them without the SDK. */
export type AgentTool = {
   name: string;
   description: string;
   tier: RiskTier;
   input: z.ZodRawShape;
   handler: (args: Record<string, unknown>) => Promise<string>;
};

export type AgentDefinition = {
   name: string;
   systemPrompt: string;
   maxTurns: number;
   /** Tiers this agent may use without a person. Default: read and propose. */
   allowedTiers?: readonly RiskTier[];
};

export type AgentRunRequest = {
   agent: AgentDefinition;
   prompt: string;
   tools: AgentTool[];
   signal: AbortSignal;
   log: (level: 'info' | 'warn' | 'error', message: string) => void;
};

export type AgentRunResult = {
   model: string | null;
   authSource: string | null;
   costUsd: number | null;
   usage: unknown;
   turns: number | null;
   finalText: string;
};

/** Runs one agent turn loop. The real one uses the Claude Agent SDK; tests and e2e inject a fake. */
export type AgentRunner = (req: AgentRunRequest) => Promise<AgentRunResult>;

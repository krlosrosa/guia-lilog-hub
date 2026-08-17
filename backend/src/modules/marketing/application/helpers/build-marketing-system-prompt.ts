export function buildMarketingSystemPrompt(input: {
  globalInstructions: string;
  agentInstructions: string;
  agentKey: string;
}): string {
  return [
    input.globalInstructions,
    `Agent: ${input.agentKey}`,
    input.agentInstructions,
  ].join('\n\n');
}

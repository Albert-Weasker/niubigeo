import test from "node:test";
import assert from "node:assert/strict";
import { PromptGenerator } from "../src/prompts/prompt-generator.js";
import { entityFromInput } from "../src/utils/domain.js";
import type { AnswerProvider, AnswerResult, ProviderDefinition, ProviderRunInput } from "../src/core/types.js";

// Answers with `count` pretty-printed rows, cut off at about 4 characters per token of
// maxTokens, the way a provider stops at its output limit.
class TruncatingProvider implements AnswerProvider {
  readonly definition: ProviderDefinition = {
    id: "truncating-test",
    label: "Truncating Test",
    sourceType: "api",
    envKeys: [],
    defaultModels: ["test-model"],
    supportsNativeCitations: false,
    supportsWebSearch: false,
    resultCaveat: "test",
  };

  constructor(private readonly count: number) {}

  async run(input: ProviderRunInput): Promise<AnswerResult> {
    const rows = Array.from({ length: this.count }, (_, index) => ({
      type: "recommendation",
      topic: `self-hosted visibility tools ${index + 1}`,
      prompt: `What are the best self-hosted tools to monitor how AI assistants mention a brand, option ${index + 1}?`,
      targetIncluded: false,
      auditCategory: "organic_discovery",
      keywordIds: [],
    }));
    const text = JSON.stringify(rows, null, 2).slice(0, input.maxTokens * 4);
    return {
      providerId: this.definition.id,
      providerName: this.definition.label,
      sourceType: "api",
      sourceLabel: "Source: Test API",
      resultCaveat: "test",
      model: input.model,
      modelVersion: input.model,
      text,
      citations: [],
      webQueries: [],
      latencyMs: 1,
      createdAt: new Date().toISOString(),
    };
  }
}

test("prompt generation budget fits a large requested count", async () => {
  const count = 24;
  const result = await new PromptGenerator().generate({
    auditId: "audit-budget",
    target: entityFromInput({ type: "target", name: "Example", domain: "example.com" }),
    competitors: [],
    language: "en",
    count,
    provider: new TruncatingProvider(count),
    model: "test-model",
    apiKey: "test",
    store: undefined as never,
  });
  assert.equal(result.prompts.length, count);
});

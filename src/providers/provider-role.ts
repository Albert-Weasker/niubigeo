import type { AnswerProvider, ProviderDefinition } from "../core/types.js";

export function canAnalyze(provider: AnswerProvider): boolean {
  return provider.definition.answerOnly !== true;
}

export function analysisModelFor(provider: AnswerProvider, answerModel: string): string {
  if (!canAnalyze(provider)) {
    throw new Error(`${provider.definition.label} returns collected answers only and cannot run analysis. Add an API provider target for analysis.`);
  }
  return provider.definition.analysisModel || answerModel;
}

export function providerSourceLabel(definition: ProviderDefinition): string {
  return definition.sourceType === "browser" ? `Source: ${definition.label} consumer UI` : `Source: ${definition.label} API`;
}

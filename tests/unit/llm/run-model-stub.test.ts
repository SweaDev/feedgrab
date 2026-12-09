import { expect, test } from 'bun:test';
import type { LanguageModel } from 'ai';
import { FeedgrabError } from '../../../src/errors';
import { runModel } from '../../../src/llm/run-model.stub';

test('the bundle stub refuses models with LLM_MODEL_UNSUPPORTED_IN_BUNDLE', async () => {
  const err = await runModel({}, {} as LanguageModel).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(FeedgrabError);
  expect((err as FeedgrabError).code).toBe('LLM_MODEL_UNSUPPORTED_IN_BUNDLE');
});

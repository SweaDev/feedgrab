import { expect, test } from 'bun:test';
import { FeedgrabError } from '../../../src/errors';
import { parseLlmRequest } from '../../../src/llm/contract';

test('parseLlmRequest returns a valid request typed', () => {
  const req = { task: 'classify', items: [{ id: 'a', text: 'hello' }], criteria: ['ads'] };
  const parsed = parseLlmRequest(req);
  expect(parsed.task).toBe('classify');
});

test('parseLlmRequest throws LLM_BAD_REQUEST for anything else', () => {
  for (const bad of [null, 'x', { task: 'nope' }, { task: 'classify', items: 'x', criteria: [] }]) {
    let err: unknown;
    try {
      parseLlmRequest(bad);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(FeedgrabError);
    expect((err as FeedgrabError).code).toBe('LLM_BAD_REQUEST');
  }
});

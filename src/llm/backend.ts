import type { LanguageModel } from 'ai';
import { FeedgrabError, toFeedgrabError } from '../errors';
import type { LlmBackend } from '../types';
import type { LlmRequest, ResponseFor } from './contract';
import { isLanguageModel, validateResponse } from './proxy';

/** A backend that answers validated responses. */
export type ResolvedBackend = <R extends LlmRequest>(
  req: R,
  opts?: { signal?: AbortSignal },
) => Promise<ResponseFor<R['task']>>;

/**
 * Normalizes an `LlmBackend`: proxy functions get their responses validated; models are run
 * through the lazily imported `run-model` (keeps `ai` out of the core unless a model is used).
 */
export function resolveBackend(b: LlmBackend): ResolvedBackend {
  if (typeof b === 'function') {
    return async (req, opts) => {
      let res: unknown;
      try {
        res = await b(req, opts);
      } catch (e) {
        throw toFeedgrabError(e, 'LLM_UNAVAILABLE');
      }
      return validateResponse(req.task, res) as never;
    };
  }
  if (!isLanguageModel(b)) {
    return async () => {
      throw new FeedgrabError('LLM_CONFIG', 'llm must be a proxy function or a LanguageModel');
    };
  }
  const model = b as LanguageModel;
  return async (req, opts) => {
    const { runModel } = await import('./run-model');
    return validateResponse(req.task, await runModel(req, model, opts)) as never;
  };
}

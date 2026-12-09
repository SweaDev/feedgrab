import { resolveBackend } from '../llm/backend';
import type { DetectOptions, FeedDescriptor } from '../types';
import { descriptorFromCandidate, uniqueById } from './descriptor';
import { findCandidates } from './heuristic';
import { refineWithLlm } from './llm-refine';

/**
 * Proposes feeds for a document: the heuristic pass, then an optional LLM refinement.
 * Never throws because of the LLM (errors go to `onLlmError`).
 * @example
 * const proposals = await detectFeeds(document);
 * proposals[0].container // { type: 'css', value: '.timeline' }
 */
export async function detectFeeds(
  doc: Document,
  opts: DetectOptions = {},
): Promise<FeedDescriptor[]> {
  const candidates = findCandidates(doc, opts);
  if (opts.llm) return refineWithLlm(doc, candidates, resolveBackend(opts.llm), opts);
  return uniqueById(
    candidates.map((c) => descriptorFromCandidate(c, 'heuristic')),
    (d) => d.id,
  );
}

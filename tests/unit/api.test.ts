import { expect, test } from 'bun:test';
import pkg from '../../package.json';
import * as article from '../../src/article';
import * as core from '../../src/index';
import * as llm from '../../src/llm/index';
import * as providers from '../../src/llm/providers';
import * as overlay from '../../src/overlay/index';
import * as page from '../../src/page';
import * as server from '../../src/server';

const valueKeys = (m: object) => Object.keys(m).sort();

test('feedgrab (core) value exports', () => {
  expect(valueKeys(core)).toEqual(
    [
      'detectFeeds',
      'inspectFromElement',
      'detectFromSelector',
      'suggestPermalinkParams',
      'suggestPermalinks',
      'suggestStructure',
      'matchStructure',
      'findReferenceItem',
      'captureSample',
      'checkDescriptor',
      'contentField',
      'describeFeed',
      'FIELD_NAMES',
      'fieldRuleFor',
      'suggestFields',
      'structureCoverage',
      'partCoverage',
      'partText',
      'generateSelector',
      'registerProvider',
      'resolveProvider',
      'canonicalUrl',
      'permalinkId',
      'shortItemId',
      'itemIdFor',
      'CONTENT_KINDS',
      'MEDIA_KINDS',
      'FILE_PROVIDER',
      'providerLabel',
      'OVERLAY_ATTR',
      'validateSelector',
      'matchSelector',
      'openFeed',
      'removeItem',
      'removeParts',
      'matchProfile',
      'createProfile',
      'serializeProfile',
      'parseProfile',
      'CURRENT_PROFILE_VERSION',
      'createLlmProxy',
      'registerXPathEngine',
      'FeedgrabError',
      'BUILTIN_RULES',
      'VERSION',
    ].sort(),
  );
  expect(core.VERSION).toBe(pkg.version);
});

test('feedgrab/llm, /llm/providers, /server, /overlay, /page, /article', () => {
  expect(valueKeys(llm)).toEqual([
    'DEFAULT_BASE_URLS',
    'LlmConfigSchema',
    'createModel',
    'createModelFromEnv',
    'handleLlmRequest',
    'parseLlmRequest',
    'readEnvConfig',
  ]);
  expect(Object.keys(providers.allProviders).sort()).toEqual([
    'gemini',
    'ollama',
    'openai',
    'openrouter',
  ]);
  expect(valueKeys(server)).toEqual(['disposeDocument', 'parseHtml']);
  expect(valueKeys(page)).toEqual(['describePage', 'describePageItem']);
  expect(valueKeys(article)).toEqual(['extractArticle']);
  expect(valueKeys(overlay)).toEqual([
    'DARK_THEME',
    'DEFAULT_THEME',
    'createHighlighter',
    'openOverlay',
    'overlayItem',
    'pickElement',
    'themeToCss',
  ]);
  expect(overlay.DARK_THEME.colorScheme).toBe('dark');
  expect(overlay.DEFAULT_THEME.colors.feed).toBe('#2563eb');
});

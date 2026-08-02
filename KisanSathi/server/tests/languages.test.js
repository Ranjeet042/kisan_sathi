// Unit tests for the supported-language table and its lookup helpers.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { SUPPORTED_LANGUAGES, LANG_CODES, isSupportedLang, toBcp47 } from '../src/utils/languages.js';

test('every language entry has a code, label and BCP-47 tag', () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    assert.ok(lang.code, 'missing code');
    assert.ok(lang.label, `missing label for ${lang.code}`);
    assert.match(lang.bcp47, /^[a-z]{2,3}-IN$/, `bad bcp47 for ${lang.code}`);
    assert.ok(lang.script, `missing script for ${lang.code}`);
  }
});

test('language codes are unique', () => {
  assert.equal(new Set(LANG_CODES).size, LANG_CODES.length);
});

test('isSupportedLang rejects unknown, empty and non-string codes', () => {
  assert.equal(isSupportedLang('bn'), true);
  assert.equal(isSupportedLang('EN'), false);
  assert.equal(isSupportedLang(''), false);
  assert.equal(isSupportedLang(undefined), false);
});

test('toBcp47 maps known codes and defaults to en-IN', () => {
  assert.equal(toBcp47('hi'), 'hi-IN');
  assert.equal(toBcp47('sat'), 'sat-IN');
  assert.equal(toBcp47('xx'), 'en-IN');
  assert.equal(toBcp47(undefined), 'en-IN');
});

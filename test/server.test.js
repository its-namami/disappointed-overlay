const test = require('node:test');
const assert = require('node:assert');
const { isExtensionRequest } = require('../src/server');

test('token is only given to browser extensions', () => {
  // Captured from the real extension in Edge and Helium: no Origin header.
  assert.equal(isExtensionRequest({ 'sec-fetch-site': 'none', 'sec-fetch-mode': 'cors' }), true);
  assert.equal(isExtensionRequest({ origin: 'chrome-extension://abc' }), true);
  // Web pages, with and without CORS, and a URL opened in a tab.
  assert.equal(isExtensionRequest({ origin: 'https://evil.example', 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'cors' }), false);
  assert.equal(isExtensionRequest({ 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors' }), false);
  assert.equal(isExtensionRequest({ 'sec-fetch-site': 'none', 'sec-fetch-mode': 'navigate' }), false);
  assert.equal(isExtensionRequest({}), false);
});
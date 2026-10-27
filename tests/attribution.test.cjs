const { test } = require('node:test');
const assert = require('node:assert/strict');
const { capture } = require('../public/attribution.js');
const storage = () => { const data = new Map(); return { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) }; };
test('preserves Google campaign and click ID after a direct return', () => {
  const s = storage();
  capture('https://example.com/?utm_source=google&utm_medium=cpc&utm_campaign=ks-vendas&gclid=click123', '', s, 1000);
  const result = capture('https://example.com/', '', s, 2000);
  assert.equal(result.utm_campaign, 'ks-vendas');
  assert.equal(result.gclid, 'click123');
});
test('new campaign replaces last touch without mixing click IDs', () => {
  const s = storage();
  capture('https://example.com/?gclid=old', '', s, 1000);
  const result = capture('https://example.com/?utm_source=facebook&utm_campaign=new', '', s, 2000);
  assert.equal(result.gclid, '');
  assert.equal(result.first_touch.gclid, 'old');
  assert.equal(result.utm_campaign, 'new');
});
test('Google click IDs infer source and medium, never invent a campaign', () => {
  const result = capture('https://example.com/?wbraid=abc', '', storage(), 1000);
  assert.equal(result.utm_source, 'google');
  assert.equal(result.utm_medium, 'cpc');
  assert.equal(result.utm_campaign, '');
});
test('expired attribution is cleared and unavailable storage is tolerated', () => {
  const s = storage();
  capture('https://example.com/?gclid=old', '', s, 1000);
  assert.equal(capture('https://example.com/', '', s, 1000 + 91 * 86400000).gclid, '');
  assert.equal(capture('https://example.com/?gclid=new', '', { getItem() { throw Error(); }, setItem() { throw Error(); } }).gclid, 'new');
});
test('normalizes the actual Google Ads campaign URL seen in n8n', () => {
  const result = capture('https://example.com/?utm_source=google-ads&utm_campaign=leads-imoveis-bombinhas&gad_campaignid=24123186392&gclid=test', '', storage(), 1000);
  assert.equal(result.utm_source, 'google');
  assert.equal(result.utm_medium, 'cpc');
  assert.equal(result.campaign_id, '24123186392');
  assert.equal(result.original_utm_source, 'google-ads');
});

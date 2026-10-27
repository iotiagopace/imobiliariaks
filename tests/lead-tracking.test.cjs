const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function page(ok) {
  const saved = new Map();
  const storage = { getItem: k => saved.get(k), setItem: (k, v) => saved.set(k, v) };
  const listeners = {};
  const button = { disabled: false };
  const status = {};
  let resets = 0;
  const form = {
    querySelector: s => s === 'button' ? button : status,
    addEventListener: (name, fn) => listeners[name] = fn,
    reset: () => resets++
  };
  const window = { localStorage: storage };
  const requests = [];
  const context = vm.createContext({ window, URL, URLSearchParams, Date, Math,
    location: { href: 'https://example.com/', search: '' },
    document: { title: 'KS', referrer: '', querySelectorAll: s => s === '[data-lead-form]' ? [form] : [],
      querySelector: () => ({ content: 'https://n8n.example/webhook/ks' }) },
    crypto: { randomUUID: () => 'test-lead-id' },
    FormData: class { *[Symbol.iterator]() { yield ['nome', 'TESTE']; yield ['finalidade', 'Quero investir']; } },
    IntersectionObserver: class { observe() {} }, matchMedia: () => ({ matches: true }),
    fetch: async (url, options) => { requests.push(JSON.parse(options.body)); return { ok, status: ok ? 200 : 500 }; },
    console: { warn() {} }, setInterval() {}, clearInterval() {}
  });
  vm.runInContext(fs.readFileSync('public/attribution.js', 'utf8'), context);
  window.KSAttribution.capture('https://example.com/?utm_source=google-ads&utm_campaign=ks&gclid=click123', '', storage);
  vm.runInContext(fs.readFileSync('public/main.js', 'utf8'), context);
  return { submit: () => listeners.submit({ preventDefault() {} }), requests, window, button, status, resets: () => resets };
}
test('actual form handler sends retained campaign to n8n and emits one confirmed lead', async () => {
  const p = page(true);
  await p.submit();
  assert.equal(p.requests[0].utm_campaign, 'ks');
  assert.equal(p.requests[0].utm_medium, 'cpc');
  assert.equal(p.requests[0].gclid, 'click123');
  assert.equal(p.requests[0].origem, 'google / cpc');
  assert.equal(p.requests[0].lead_id, 'test-lead-id');
  assert.equal(p.window.dataLayer.filter(e => e.event === 'generate_lead').length, 1);
  assert.equal(p.resets(), 1);
});
test('webhook failure does not count a lead or reset contact fields', async () => {
  const p = page(false);
  await p.submit();
  assert.equal(p.window.dataLayer.filter(e => e.event === 'generate_lead').length, 0);
  assert.equal(p.resets(), 0);
  assert.equal(p.button.disabled, false);
});

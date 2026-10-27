(function (root) {
  const fields = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_id', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid', 'gad_campaignid', 'fbclid', 'ttclid', 'campaign_id', 'adgroup_id', 'ad_id', 'network', 'device', 'matchtype'];
  const key = 'ks_attribution_v1';
  const ttl = 90 * 24 * 60 * 60 * 1000;
  function capture(url, referrer, storage, now = Date.now()) {
    const params = new URL(url).searchParams;
    const current = Object.fromEntries(fields.map(field => [field, (params.get(field) || '').slice(0, 500)]));
    const tagged = fields.some(field => current[field]);
    let saved;
    try { saved = JSON.parse(storage.getItem(key)); } catch (_) { /* Storage is optional. */ }
    if (!saved || now - saved.updated_at > ttl) saved = null;
    if (!saved || tagged) {
      const touch = { ...current, landing_url: url, referrer, captured_at: new Date(now).toISOString() };
      if (/^google[-_]ads$/i.test(touch.utm_source)) {
        touch.original_utm_source = touch.utm_source;
        touch.utm_source = 'google';
        if (!touch.utm_medium) touch.utm_medium = 'cpc';
      }
      if (!touch.utm_source && (touch.gclid || touch.gbraid || touch.wbraid)) touch.utm_source = 'google';
      if (!touch.utm_medium && (touch.gclid || touch.gbraid || touch.wbraid)) touch.utm_medium = 'cpc';
      if (!touch.campaign_id) touch.campaign_id = touch.gad_campaignid || touch.utm_id;
      saved = { first_touch: saved?.first_touch || touch, last_touch: touch, updated_at: now };
      try { storage.setItem(key, JSON.stringify(saved)); } catch (_) { /* Private mode still captures this visit. */ }
    }
    return { ...saved.last_touch, first_touch: saved.first_touch, last_touch: saved.last_touch };
  }
  root.KSAttribution = { capture, fields };
  if (typeof module !== 'undefined') module.exports = root.KSAttribution;
})(typeof window === 'undefined' ? globalThis : window);

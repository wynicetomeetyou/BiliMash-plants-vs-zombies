/*
 * BV parsing and homepage selectors adapted from bilibili-cleaner (MIT).
 * Copyright (c) 2023 festoney8. See THIRD_PARTY_NOTICES.md and
 * licenses/bilibili-cleaner-MIT.txt for source paths, commit and full license.
 */
(() => {
  'use strict';
  if (globalThis.BiliMashBilibili) return;

  const CARD_SELECTORS = '.bili-video-card,.feed-card,.bili-feed-card';
  // Minimal upstream helper, with additional URL/length validation below.
  const bvidPattern = /(BV[1-9A-HJ-NP-Za-km-z]+)/;
  const matchBvid = value => bvidPattern.exec(value)?.[1] ?? null;
  const isHomepage = () => location.origin === 'https://www.bilibili.com' && location.pathname === '/';

  function videoIdentity(href) {
    try {
      const url = new URL(href, location.href);
      if (!['http:', 'https:'].includes(url.protocol) || !['www.bilibili.com', 'bilibili.com'].includes(url.hostname) || url.username || url.password) return null;
      const segment = /^\/video\/([^/]+)\/?$/.exec(url.pathname)?.[1];
      const id = segment && matchBvid(segment);
      if (!id || id.length !== 12 || segment !== id) return null;
      return { id, bvid: id, url: 'https://www.bilibili.com/video/' + id + '/' };
    } catch { return null; }
  }

  function readCard(node) {
    if (!(node instanceof HTMLElement) || !node.matches(CARD_SELECTORS) || node.ownerDocument !== document) return null;
    if (node.closest('.bili-ad-card,.ad-card,.bili-live-card,[data-is-ad="true"]') || node.querySelector('.bili-video-card__info--ad')) return null;
    const identities = new Map();
    for (const anchor of node.querySelectorAll('a[href]')) {
      const identity = videoIdentity(anchor.getAttribute('href'));
      if (identity) identities.set(identity.id, identity);
    }
    if (identities.size !== 1) return null;
    const identity = identities.values().next().value;
    const dataBvid = node.getAttribute('data-bvid');
    if (dataBvid && dataBvid !== identity.id) return null;
    const titleNode = node.querySelector('.bili-video-card__info--tit a,.bili-video-card__info--tit,h3 a,h3');
    const title = (titleNode?.getAttribute('title') || titleNode?.textContent || '').replace(/\s+/g, ' ').trim();
    if (!title) return null;
    return { ...identity, title, node };
  }

  function isVisible(node) {
    if (!node.isConnected) return false;
    const rect = node.getBoundingClientRect(), style = getComputedStyle(node);
    return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility === 'visible' && style.opacity !== '0';
  }

  function createAdapter({ onChange, onLayout } = {}) {
    const records = new Map();
    let disposed = false;

    function scan() {
      if (disposed || !isHomepage()) return [];
      // Normalize structure before visibility: a visible wrapper around a hidden
      // inner card must never become a second/replacement identity candidate.
      return [...document.querySelectorAll(CARD_SELECTORS)]
        .filter(node => !node.querySelector(CARD_SELECTORS))
        .map(readCard).filter(card => card && isVisible(card.node));
    }

    function list() {
      return [...records.values()].map(record => ({
        id: record.id, bvid: record.id, title: record.title, url: record.url,
        node: record.node, hidden: !!record.saved,
        desiredHidden: record.desiredHidden, status: record.status
      }));
    }

    function notify() { if (!disposed) onChange?.(list()); }

    function restoreNode(record) {
      const saved = record.saved;
      record.saved = null;
      if (!saved) return false;
      // Some page renderers clone DOM, including our temporary styles. An
      // unpredictable ownership token identifies those copies without guessing
      // that another site's hidden node belongs to us.
      const copies=[...document.querySelectorAll('[data-bilimash-hidden="'+saved.token+'"]')];
      for(const node of new Set([saved.node,...copies]))restoreSaved(saved,node);
      return true;
    }

    function restoreSaved(saved,node) {
      const { value, priority, hadStyle, opacity, opacityPriority, inert } = saved;
      // Do not overwrite a visibility value changed by the site or another tool.
      if (node.style.getPropertyValue('visibility') === 'hidden' && node.style.getPropertyPriority('visibility') === 'important') {
        if (value) node.style.setProperty('visibility', value, priority);
        else node.style.removeProperty('visibility');
      }
      if (node.style.getPropertyValue('opacity') === '0' && node.style.getPropertyPriority('opacity') === 'important') {
        if (opacity) node.style.setProperty('opacity', opacity, opacityPriority);
        else node.style.removeProperty('opacity');
      }
      if (node.getAttribute('inert') === '') {
        if (inert === null) node.removeAttribute('inert');
        else node.setAttribute('inert', inert);
      }
      // CSSOM writes normalize spacing in unrelated custom properties. Restore
      // the original spelling only when the entire declaration still matches;
      // a concurrent website style change must remain untouched.
      if (saved.rawStyle !== null && node.style.cssText === saved.cssText) node.setAttribute('style', saved.rawStyle);
      if (!hadStyle && !node.style.length) {
        // Flush pending CSSOM serialization before removing an empty attribute.
        node.getAttribute('style');
        node.removeAttribute('style');
      }
      if(node.getAttribute('data-bilimash-hidden')===saved.token){
        if(saved.previousOwner===null)node.removeAttribute('data-bilimash-hidden');
        else node.setAttribute('data-bilimash-hidden',saved.previousOwner);
      }
    }

    function hideNode(record) {
      if (record.saved || !record.node) return;
      const node = record.node;
      const hadStyle = node.hasAttribute('style');
      record.saved = {
        token:crypto.randomUUID(),previousOwner:node.getAttribute('data-bilimash-hidden'),
        rawStyle: node.getAttribute('style'), cssText: node.style.cssText,
        node, value: node.style.getPropertyValue('visibility'),
        priority: node.style.getPropertyPriority('visibility'), hadStyle,
        opacity: node.style.getPropertyValue('opacity'),
        opacityPriority: node.style.getPropertyPriority('opacity'), inert: node.getAttribute('inert')
      };
      node.setAttribute('data-bilimash-hidden',record.saved.token);
      node.style.setProperty('visibility', 'hidden', 'important');
      // Bilibili's stats explicitly set visibility:visible. Hide the entire
      // composited subtree and disable its links without changing child nodes.
      node.style.setProperty('opacity', '0', 'important');
      node.inert = true;
    }

    function reconcile() {
      if (disposed) return;
      if (!isHomepage()) { restoreAll(); return; }
      let changed = false;
      const invalid = new Set();
      for (const record of records.values()) {
        const current = record.node?.isConnected ? readCard(record.node) : null;
        if (current?.id !== record.id) {
          if (restoreNode(record)) changed = true;
          invalid.add(record);
        }
      }
      // Release every old binding before finding replacements. Several hidden
      // nodes can be recycled in one DOM batch, including swapping their BV IDs.
      const candidates = invalid.size ? scan() : [];
      for (const record of records.values()) {
        let current = record.node?.isConnected ? readCard(record.node) : null;
        if (invalid.has(record)) {
          const matches = candidates.filter(card => card.id === record.id);
          current = matches.length === 1 ? matches[0] : null;
          const status = matches.length > 1 ? 'ambiguous' : current ? 'ready' : 'missing';
          if (record.node !== current?.node || record.status !== status) changed = true;
          record.node = current?.node || null;
          record.status = status;
        }
        if (current) {
          if (record.title !== current.title || record.status !== 'ready') changed = true;
          record.title = current.title;
          record.status = 'ready';
          if (record.desiredHidden && !record.saved) { hideNode(record); changed = true; }
        }
      }
      if (changed) notify();
    }

    function cardFromTarget(target) {
      if (disposed || !isHomepage() || !(target instanceof Element)) return null;
      const node = target.closest(CARD_SELECTORS), card = readCard(node);
      return card && isVisible(node) ? card : null;
    }

    function select(node) {
      if (disposed || !isHomepage()) return { ok: false, reason: 'inactive' };
      const card = readCard(node);
      if (!card || !isVisible(node)) return { ok: false, reason: 'invalid-card' };
      if (records.has(card.id)) return { ok: false, reason: 'duplicate' };
      if (records.size >= 5) return { ok: false, reason: 'limit' };
      records.set(card.id, { ...card, desiredHidden: false, saved: null, status: 'ready' });
      notify();
      return { ok: true, id: card.id };
    }

    function hide(id) {
      if (disposed || !isHomepage()) return { ok: false, reason: 'inactive' };
      reconcile();
      const record = records.get(id);
      if (!record) return { ok: false, reason: 'not-selected' };
      if (!record.node || record.status !== 'ready') return { ok: false, reason: record.status };
      // Re-read synchronously as well as observing mutations: no stale-node window.
      if (readCard(record.node)?.id !== id) return { ok: false, reason: 'identity-changed' };
      record.desiredHidden = true;
      hideNode(record);
      notify();
      return { ok: true };
    }

    function restore(id) {
      if (disposed) return { ok: false, reason: 'inactive' };
      const record = records.get(id);
      if (!record) return { ok: false, reason: 'not-selected' };
      record.desiredHidden = false;
      restoreNode(record);
      reconcile();
      notify();
      return { ok: true };
    }

    function restoreAll() {
      let restored = 0;
      for (const record of records.values()) {
        record.desiredHidden = false;
        if (restoreNode(record)) restored++;
      }
      notify();
      return { restored };
    }

    function deselect(id) {
      if (disposed || !records.has(id)) return { ok: false, reason: 'not-selected' };
      const record = records.get(id);
      restoreNode(record);
      records.delete(id);
      notify();
      return { ok: true };
    }

    const observer = new MutationObserver(() => {
      if (records.size) reconcile();
      // A card can move without changing its identity or selection state.
      onLayout?.();
    });
    observer.observe(document.body, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['href', 'data-bvid', 'class']
    });

    function dispose() {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      for (const record of records.values()) restoreNode(record);
      records.clear();
    }

    return Object.freeze({ scan, cardFromTarget, select, deselect, list, hide, restore, restoreAll, dispose });
  }

  globalThis.BiliMashBilibili = Object.freeze({ createAdapter });
})();

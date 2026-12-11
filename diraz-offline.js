/* Diraz Perfume - Offline helper
   1) يسجّل Service Worker
   2) يخزّن ردود Supabase (GET فقط) مشفّرة AES-GCM بمفتاح مربوط بجهاز الزبون
   3) إذا ماكو نت يرجّع آخر نسخة محفوظة
   4) يعرض شريط "بدون إنترنت"
   لا يعدّل أي كود عندك: يكفي تضيفه كسطر script بالصفحة */
(function () {
  'use strict';

  /* ---------- 1) Service Worker ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }

  /* ---------- 2) شريط بدون إنترنت ---------- */
  var BAR_ID = 'diraz-offline-bar';
  function showBar(show) {
    var el = document.getElementById(BAR_ID);
    if (!show) { if (el) el.remove(); return; }
    if (el) return;
    el = document.createElement('div');
    el.id = BAR_ID;
    el.textContent = 'أنت بدون إنترنت، تظهر النسخة المحفوظة. تقدر تطلب عادي، والطلب يوصل تلقائياً أول ما يرجع النت. الدعم والمساعد يحتاجون اتصال.';
    el.style.cssText =
      'position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#222;color:#fff;' +
      'font:14px sans-serif;text-align:center;padding:8px 12px;direction:rtl;pointer-events:none;';
    (document.body || document.documentElement).appendChild(el);
  }
  window.addEventListener('offline', function () { showBar(true); });
  window.addEventListener('online', function () { showBar(false); });
  document.addEventListener('DOMContentLoaded', function () {
    if (navigator.onLine === false) showBar(true);
  });

  /* ---------- 3) كاش مشفّر لـ Supabase ---------- */
  if (!window.indexedDB || !window.crypto || !crypto.subtle || !window.fetch) return;

  var DB_NAME = 'diraz_offline';
  var STORE = 'kv';
  var MAX_AGE = 1000 * 60 * 60 * 24 * 30; // 30 يوم
  var dbPromise = null;
  var keyPromise = null;

  function openDB() {
    if (!dbPromise) {
      dbPromise = new Promise(function (resolve, reject) {
        var r = indexedDB.open(DB_NAME, 1);
        r.onupgradeneeded = function () { r.result.createObjectStore(STORE); };
        r.onsuccess = function () { resolve(r.result); };
        r.onerror = function () { reject(r.error); };
      });
    }
    return dbPromise;
  }
  function idbGet(k) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var r = db.transaction(STORE, 'readonly').objectStore(STORE).get(k);
        r.onsuccess = function () { resolve(r.result); };
        r.onerror = function () { reject(r.error); };
      });
    });
  }
  function idbSet(k, v) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(v, k);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  // مفتاح غير قابل للتصدير، يتولّد مرة وحدة ويبقى بجهاز الزبون
  function getKey() {
    if (!keyPromise) {
      keyPromise = idbGet('__key').then(function (k) {
        if (k) return k;
        return crypto.subtle
          .generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
          .then(function (nk) { return idbSet('__key', nk).then(function () { return nk; }); });
      });
    }
    return keyPromise;
  }

  var enc = new TextEncoder();
  var dec = new TextDecoder();

  function save(url, rec) {
    return getKey().then(function (key) {
      var iv = crypto.getRandomValues(new Uint8Array(12));
      return crypto.subtle
        .encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(JSON.stringify(rec)))
        .then(function (ct) { return idbSet('r:' + url, { iv: iv, data: new Uint8Array(ct) }); });
    });
  }
  function load(url) {
    return idbGet('r:' + url).then(function (row) {
      if (!row) return null;
      return getKey().then(function (key) {
        return crypto.subtle
          .decrypt({ name: 'AES-GCM', iv: row.iv }, key, row.data)
          .then(function (pt) {
            var rec = JSON.parse(dec.decode(pt));
            if (Date.now() - rec.t > MAX_AGE) return null;
            return rec;
          });
      });
    }).catch(function () { return null; });
  }

  // نخزّن فقط GET لـ Supabase REST
  function cacheKeyFor(input, init) {
    try {
      var isReq = typeof Request !== 'undefined' && input instanceof Request;
      var method = ((init && init.method) || (isReq && input.method) || 'GET').toUpperCase();
      if (method !== 'GET') return null;
      var url = new URL(isReq ? input.url : String(input), location.href);
      if (url.hostname.indexOf('supabase.co') === -1) return null;
      if (url.pathname.indexOf('/rest/v1/') !== 0) return null;
      return url.href;
    } catch (e) { return null; }
  }

  var origFetch = window.fetch.bind(window);

  window.fetch = function (input, init) {
    var key = cacheKeyFor(input, init);
    if (!key) return origFetch(input, init);

    return origFetch(input, init)
      .then(function (res) {
        if (res.ok) {
          var copy = res.clone();
          copy.text().then(function (body) {
            return save(key, {
              t: Date.now(),
              body: body,
              ct: copy.headers.get('content-type') || 'application/json',
              cr: copy.headers.get('content-range') || ''
            });
          }).catch(function () {});
        }
        return res;
      })
      .catch(function (err) {
        if (err && err.name === 'AbortError') throw err;
        return load(key).then(function (rec) {
          if (!rec) throw err;
          var headers = { 'Content-Type': rec.ct, 'X-Diraz-Offline': '1' };
          if (rec.cr) headers['Content-Range'] = rec.cr;
          return new Response(rec.body, { status: 200, headers: headers });
        });
      });
  };
})();

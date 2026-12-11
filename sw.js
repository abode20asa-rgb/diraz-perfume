// Diraz service worker — الإشعارات (Push) + العمل بدون إنترنت
// ارفعه في الجذر بجانب index.html. غيّر VERSION كل ما ترفع تحديث كبير.
var VERSION = 'diraz-v2';

var SHELL = [
  '/', '/index.html', '/perfumes.html',
  '/perfumes-data.js', '/supabase-config.js',
  '/diraz-review-notice.js', '/diraz-push.js',
  '/diraz-assistant.js?v=3', '/diraz-offline.js',
  '/manifest.webmanifest',
  '/images/logo.jpg', '/images/bottle_main.png',
  '/favicon.png', '/favicon.ico', '/icon-192.png', '/apple-touch-icon.png'
];

// مواقع خارجية تنخزن (خطوط Google و three.js)
var CDN_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(VERSION).then(function(c){
      return Promise.allSettled(SHELL.map(function(u){ return c.add(u); }));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== VERSION; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

/* ---------- الكاش ---------- */

// الشبكة أولاً (حتى يوصل الزبون آخر نسخة)، وإذا بطيئة أو ماكو نت تطلع المخزنة
function networkFirst(req, ms){
  return caches.open(VERSION).then(function(cache){
    return new Promise(function(resolve){
      var done = false;
      function fallback(){
        return cache.match(req, { ignoreSearch: true }).then(function(hit){
          if (hit) return hit;
          if (req.mode === 'navigate') {
            return cache.match('/perfumes.html').then(function(h){ return h || cache.match('/index.html'); });
          }
          return undefined;
        });
      }
      var timer = setTimeout(function(){
        fallback().then(function(hit){ if (hit && !done) { done = true; resolve(hit); } });
      }, ms);
      fetch(req).then(function(res){
        clearTimeout(timer);
        if (res && res.status === 200) cache.put(req, res.clone());
        if (!done) { done = true; resolve(res); }
      }).catch(function(){
        clearTimeout(timer);
        if (done) return;
        fallback().then(function(hit){ done = true; resolve(hit || Response.error()); });
      });
    });
  });
}

// الصور: تطلع المخزنة فوراً وتتحدّث بالخلفية
function staleWhileRevalidate(req){
  return caches.open(VERSION).then(function(cache){
    return cache.match(req).then(function(hit){
      var net = fetch(req).then(function(res){
        if (res && (res.status === 200 || res.type === 'opaque')) cache.put(req, res.clone());
        return res;
      }).catch(function(){ return hit; });
      return hit || net;
    });
  });
}

// خطوط ومكتبات خارجية: المخزنة أولاً
function cacheFirst(req){
  return caches.open(VERSION).then(function(cache){
    return cache.match(req).then(function(hit){
      if (hit) return hit;
      return fetch(req).then(function(res){
        if (res && (res.status === 200 || res.type === 'opaque')) cache.put(req, res.clone());
        return res;
      }).catch(function(){ return Response.error(); });
    });
  });
}

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  var url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.indexOf('/admin') === 0) return;   // الأدمن دائماً أونلاين
    if (url.pathname === '/config.json') return;        // حالة الصيانة لازم تكون مباشرة
    if (req.destination === 'image') { e.respondWith(staleWhileRevalidate(req)); return; }
    e.respondWith(networkFirst(req, 4000));
    return;
  }
  if (CDN_HOSTS.indexOf(url.hostname) !== -1) { e.respondWith(cacheFirst(req)); return; }
  if (req.destination === 'image') { e.respondWith(staleWhileRevalidate(req)); return; }
  // باقي الطلبات (Supabase وغيرها) تروح للنت مباشرة
});

/* ---------- الإشعارات (نفس كودك القديم بدون تغيير) ---------- */

self.addEventListener('push', function(event){
  var d = null;
  try { d = event.data ? event.data.json() : null; } catch(e) {}
  // إشعار بلا حمولة = ردّ جديد من فريق الدعم
  if (!d) d = { title:'💬 فريق الدعم', body:'وصلك ردّ جديد على رسالتك، اضغط لقراءته.', url:'/perfumes.html?support=1', tag:'diraz-support' };
  var opts = {
    body: d.body || '',
    icon: '/apple-touch-icon.png',
    badge: '/favicon.png',
    dir: 'rtl', lang: 'ar',
    data: { url: d.url || '/perfumes.html' }
  };
  if (d.tag) { opts.tag = d.tag; opts.renotify = true; }
  event.waitUntil(self.registration.showNotification(d.title || 'ديراز للعطور 🌸', opts));
});

self.addEventListener('notificationclick', function(event){
  event.notification.close();
  var url = new URL((event.notification.data && event.notification.data.url) || '/perfumes.html', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type:'window', includeUncontrolled:true }).then(function(list){
    for (var i=0;i<list.length;i++){ if (list[i].url.indexOf(self.location.origin)===0 && 'focus' in list[i]) { list[i].navigate(url); return list[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});

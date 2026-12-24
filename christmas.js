/* أجواء الكرسمس لديراز — تختفي وحدها بعد 6 كانون الثاني 2027 */
(function () {
  if (new Date() >= new Date(2027, 0, 7)) return;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var css = document.createElement('style');
  css.textContent =
    '.dz-x{position:fixed;left:0;right:0;pointer-events:none;z-index:9990}' +
    '.dz-lights{top:0;display:flex;justify-content:space-around;height:20px;overflow:hidden;border-top:2px solid #1f6b45}' +
    '.dz-lights i{width:8px;height:13px;border-radius:50% 50% 50% 50%/40% 40% 60% 60%;background:var(--c);box-shadow:0 0 9px 2px var(--c);animation:dzGlow 1.8s ease-in-out infinite alternate}' +
    '@keyframes dzGlow{to{opacity:.35;box-shadow:0 0 2px var(--c)}}' +
    '@media(prefers-reduced-motion:reduce){.dz-lights i{animation:none}}';
  document.head.appendChild(css);

  // شريط الأضوية
  var bar = document.createElement('div');
  bar.className = 'dz-x dz-lights';
  bar.setAttribute('aria-hidden', 'true');
  var colors = ['#d62839', '#f2b134', '#2a9d5c', '#ffffff'];
  for (var i = 0, n = Math.ceil(innerWidth / 28); i < n; i++) {
    var b = document.createElement('i');
    b.style.setProperty('--c', colors[i % 4]);
    b.style.animationDelay = (i % 4) * 0.45 + 's';
    bar.appendChild(b);
  }
  document.body.appendChild(bar);

  if (still) return;

  // الثلج
  var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  cv.className = 'dz-x';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'top:0;width:100%;height:100%';
  document.body.appendChild(cv);
  function size() { cv.width = innerWidth; cv.height = innerHeight; }
  size();
  addEventListener('resize', size);
  var flakes = [];
  for (var k = 0, m = innerWidth < 600 ? 35 : 80; k < m; k++) {
    flakes.push({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 1.5 + Math.random() * 2.5, p: Math.random() * 6 });
  }
  (function fall(t) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    ctx.shadowColor = 'rgba(150,80,110,.55)';
    ctx.shadowBlur = 4;
    flakes.forEach(function (f) {
      f.y += f.r * 0.3;
      f.x += Math.sin((t || 0) / 1200 + f.p) * 0.35;
      if (f.y > cv.height) { f.y = -5; f.x = Math.random() * cv.width; }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, 6.3);
      ctx.fill();
    });
    requestAnimationFrame(fall);
  })();
})();

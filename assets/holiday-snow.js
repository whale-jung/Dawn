(function () {
  var canvas = document.querySelector('[data-holiday-snow]');
  if (!canvas || canvas.dataset.holidaySnowReady === 'true') return;

  var context = canvas.getContext('2d');
  if (!context) return;

  canvas.dataset.holidaySnowReady = 'true';

  var flakes = [];
  var width = 0;
  var height = 0;
  var frame = 0;
  var lastFrame = 0;
  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function sizeCanvas() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }

  function createFlakes() {
    flakes = [];
    for (var index = 0; index < 70; index += 1) {
      flakes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.8 + Math.random() * 2.2,
        speed: 0.25 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function draw(time) {
    var step = lastFrame ? Math.min((time - lastFrame) / 16.666666666666668, 3) : 1;
    lastFrame = time;
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#b4c0ce';

    flakes.forEach(function (flake) {
      flake.y += flake.speed * step;
      flake.phase += 0.01 * step;
      flake.x += Math.sin(flake.phase) * 0.35 * step;

      if (flake.y > height + 4) {
        flake.y = -4;
        flake.x = Math.random() * width;
      }

      context.globalAlpha = 0.25 + flake.radius / 5;
      context.beginPath();
      context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      context.fill();
    });

    frame = window.requestAnimationFrame(draw);
  }

  function sync() {
    window.cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;

    if (document.hidden || motion.matches) {
      context.clearRect(0, 0, width, height);
      return;
    }

    frame = window.requestAnimationFrame(draw);
  }

  sizeCanvas();
  createFlakes();
  window.addEventListener('resize', sizeCanvas);

  if (typeof motion.addEventListener === 'function') {
    motion.addEventListener('change', sync);
  } else if (typeof motion.addListener === 'function') {
    motion.addListener(sync);
  }

  document.addEventListener('visibilitychange', sync);
  sync();
})();

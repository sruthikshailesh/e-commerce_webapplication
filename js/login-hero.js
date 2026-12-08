// Login page hero: a faint, slowly drifting network of dots and lines behind
// the brand and headline. Kept in its own module so the auth logic in auth.js
// stays about accounts, not pixels.
//
// The animation is turned off (one static frame) when the visitor asks for
// reduced motion.

const NODE_COUNT = 34; // well under the 40-node budget
const LINK_DISTANCE = 130; // px between two nodes before a line is drawn
const DRIFT = 0.06; // px per frame; deliberately slow

export function initLoginHero() {
  const canvas = document.getElementById("hero-canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let nodes = [];
  let frame = null;

  function createNodes() {
    nodes = [];
    for (let i = 0; i < NODE_COUNT; i += 1) {
      nodes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * DRIFT,
        vy: (Math.random() - 0.5) * DRIFT,
      });
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (nodes.length === 0) createNodes();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    // Connecting lines first, so the dots sit on top of them.
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const distance = Math.hypot(dx, dy);
        if (distance > LINK_DISTANCE) continue;

        // Fades out as the two nodes get further apart.
        const alpha = (1 - distance / LINK_DISTANCE) * 0.16;
        ctx.strokeStyle = "rgba(148, 163, 184, " + alpha.toFixed(3) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(nodes[i].x, nodes[i].y);
        ctx.lineTo(nodes[j].x, nodes[j].y);
        ctx.stroke();
      }
    }

    for (const node of nodes) {
      ctx.fillStyle = "rgba(232, 168, 74, 0.5)";
      ctx.beginPath();
      ctx.arc(node.x, node.y, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function step() {
    for (const node of nodes) {
      node.x += node.vx;
      node.y += node.vy;

      // Bounce off the panel edges so the network stays on screen.
      if (node.x <= 0 || node.x >= width) node.vx *= -1;
      if (node.y <= 0 || node.y >= height) node.vy *= -1;
      node.x = Math.min(Math.max(node.x, 0), width);
      node.y = Math.min(Math.max(node.y, 0), height);
    }

    draw();
    frame = window.requestAnimationFrame(step);
  }

  function stop() {
    if (frame !== null) {
      window.cancelAnimationFrame(frame);
      frame = null;
    }
  }

  function start() {
    stop();
    if (motionQuery.matches) {
      draw(); // one still frame, no motion
      return;
    }
    frame = window.requestAnimationFrame(step);
  }

  resize();
  start();

  window.addEventListener("resize", () => {
    resize();
    draw();
  });

  // Follow a change to the reduced-motion setting without a reload.
  if (typeof motionQuery.addEventListener === "function") {
    motionQuery.addEventListener("change", start);
  }

  // Do not burn frames while the tab is hidden.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });
}

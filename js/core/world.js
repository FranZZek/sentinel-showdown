// js/core/world.js
var WORLD = {
  w: 1280,
  h: 720,
  horizon: 300,
  // y where the ground meets the skyline
  play: { x0: 50, x1: 1230, y0: 350, y1: 675 }
  // walkable arena rectangle
};
var clamp = (v, a, b) => Math.max(a, Math.min(b, v));
var lerp = (a, b, t) => a + (b - a) * t;
var depthScale = (y) => 0.8 + 0.4 * clamp((y - WORLD.play.y0) / (WORLD.play.y1 - WORLD.play.y0), 0, 1);

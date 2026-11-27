import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reveal } from '../src/lib/actions/reveal.js';

function setupReveal(t, { rectTop = 100 } = {}) {
  const classes = new Set();
  const timers = new Map();
  let nextTimerId = 1;
  let observerCallback;
  let unobserved = false;
  let disconnected = false;

  const node = {
    classList: {
      add(...names) {
        names.forEach((name) => classes.add(name));
      },
    },
    getBoundingClientRect() {
      return { top: rectTop };
    },
  };

  const globals = {
    setTimeout(fn) {
      const id = nextTimerId++;
      timers.set(id, fn);
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    IntersectionObserver: class {
      constructor(fn) {
        observerCallback = fn;
      }
      observe() {}
      unobserve() {
        unobserved = true;
      }
      disconnect() {
        disconnected = true;
      }
    },
  };

  const restoreGlobals = [];
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    restoreGlobals.push(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }

  const action = reveal(node);
  t.after(() => {
    action.destroy();
    for (const restore of restoreGlobals) restore();
  });

  return {
    action,
    classes,
    timers,
    get unobserved() {
      return unobserved;
    },
    get disconnected() {
      return disconnected;
    },
    intersect(isIntersecting) {
      observerCallback([{ isIntersecting, target: node }], {
        unobserve() {
          unobserved = true;
        },
      });
    },
    flushTimers() {
      for (const [id, fn] of [...timers.entries()]) {
        timers.delete(id);
        fn();
      }
    },
  };
}

test('reveal adds show class on intersection and cancels fallback timer', (t) => {
  const env = setupReveal(t);
  assert.equal(env.timers.size, 1);
  env.intersect(true);
  assert.ok(env.classes.has('show'));
  assert.ok(env.unobserved);
  assert.equal(env.timers.size, 0);
});

test('reveal shows scrolled-past elements without animation', (t) => {
  const env = setupReveal(t, { rectTop: -40 });
  env.flushTimers();
  assert.ok(env.classes.has('show'));
  assert.ok(env.classes.has('show-no-animation'));
  assert.ok(env.disconnected);
});

test('reveal destroy clears pending timer and disconnects observer', (t) => {
  const env = setupReveal(t, { rectTop: -40 });
  assert.equal(env.timers.size, 1);
  env.action.destroy();
  assert.equal(env.timers.size, 0);
  assert.ok(env.disconnected);
  env.flushTimers();
  assert.ok(!env.classes.has('show'));
});

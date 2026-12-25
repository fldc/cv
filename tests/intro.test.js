import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Intro } from '../src/lib/utils/intro.js';

function setup(
  t,
  {
    reducedMotion = false,
    canvasAvailable = true,
    hasHeading = true,
    hasSiblings = true,
    fontsReady,
  } = {}
) {
  const frames = new Map();
  const classes = new Set();
  const listeners = new Set();
  let frameId = 0;
  let visibilityCallback;
  let disconnected = false;
  let draws = 0;
  let measuredWidth = 12;
  const before = hasSiblings
    ? { textContent: 'Hello! My name is', style: {} }
    : null;
  const after = hasSiblings
    ? { textContent: "and I'm a systems developer.", style: {} }
    : null;
  const canvas = {
    attributes: {},
    removed: false,
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    getContext() {
      return canvasAvailable ? context : null;
    },
    remove() {
      this.removed = true;
    },
  };
  const context = {
    canvas,
    fillStyleWrites: 0,
    _fillStyle: '',
    get fillStyle() {
      return this._fillStyle;
    },
    set fillStyle(value) {
      this._fillStyle = value;
      this.fillStyleWrites++;
    },
    clearRect() {
      draws++;
    },
    fillText() {},
    measureText() {
      return { width: measuredWidth };
    },
  };
  const heading = {
    textContent: 'Fredrik Storm',
    previousElementSibling: before,
    nextElementSibling: after,
    after(node) {
      this.nextElementSibling = node;
    },
  };
  const container = {
    classList: {
      add(name) {
        classes.add(name);
      },
      remove(name) {
        classes.delete(name);
      },
    },
    querySelector(selector) {
      assert.equal(selector, 'h1');
      return hasHeading ? heading : null;
    },
  };
  const motion = {
    matches: reducedMotion,
    addEventListener(type, fn) {
      assert.equal(type, 'change');
      listeners.add(fn);
    },
    removeEventListener(type, fn) {
      assert.equal(type, 'change');
      listeners.delete(fn);
    },
  };
  const globals = {
    document: {
      createElement: () => canvas,
      ...(fontsReady ? { fonts: { ready: fontsReady } } : {}),
    },
    window: {
      getComputedStyle: () => ({ getPropertyValue: () => '20px' }),
      matchMedia(query) {
        assert.equal(query, '(prefers-reduced-motion: reduce)');
        return motion;
      },
      requestAnimationFrame(fn) {
        const id = frameId++;
        frames.set(id, fn);
        return id;
      },
      cancelAnimationFrame(id) {
        frames.delete(id);
      },
    },
    IntersectionObserver: class {
      constructor(fn) {
        visibilityCallback = fn;
      }
      observe() {}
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
  const intro = new Intro(container);
  t.after(() => {
    intro.destroy();
    for (const restore of restoreGlobals) restore();
  });
  return {
    intro,
    frames,
    heading,
    canvas,
    context,
    classes,
    listeners,
    before,
    after,
    setMeasuredWidth(width) {
      measuredWidth = width;
    },
    get draws() {
      return draws;
    },
    get disconnected() {
      return disconnected;
    },
    visible(isIntersecting) {
      visibilityCallback([{ isIntersecting }]);
    },
    reduced(matches) {
      motion.matches = matches;
      for (const listener of listeners) listener();
    },
    tick() {
      const callbacks = [...frames.values()];
      frames.clear();
      for (const fn of callbacks) fn();
    },
  };
}

test('repeated visible notifications keep one loop and leaving cancels it', (t) => {
  const env = setup(t);
  env.visible(true);
  env.visible(true);
  assert.equal(env.frames.size, 1);
  env.tick();
  assert.equal(env.frames.size, 1);
  env.visible(false);
  assert.equal(env.frames.size, 0);
  env.visible(true);
  assert.equal(env.frames.size, 1);
});

test('reduced motion draws a static header without scheduling animation', (t) => {
  const env = setup(t, { reducedMotion: true });
  assert.equal(env.draws, 1);
  env.visible(true);
  assert.equal(env.frames.size, 0);
  assert.ok(env.before.style.backgroundImage.startsWith('linear-gradient'));
  assert.ok(env.after.style.backgroundImage.startsWith('linear-gradient'));
});

test('motion preference changes stop and resume only while visible', (t) => {
  const env = setup(t);
  env.visible(true);
  env.reduced(true);
  assert.equal(env.frames.size, 0);
  env.reduced(false);
  assert.equal(env.frames.size, 1);
  env.visible(false);
  env.reduced(true);
  env.reduced(false);
  assert.equal(env.frames.size, 0);
});

test('enhancement preserves the heading and cleanup removes animation resources', (t) => {
  const env = setup(t);
  assert.equal(env.heading.textContent, 'Fredrik Storm');
  assert.equal(env.heading.nextElementSibling, env.canvas);
  assert.equal(env.canvas.attributes['aria-hidden'], 'true');
  assert.ok(env.classes.has('intro-ready'));
  env.visible(true);
  env.intro.destroy();
  assert.equal(env.frames.size, 0);
  assert.equal(env.listeners.size, 0);
  assert.ok(env.disconnected);
  assert.ok(env.canvas.removed);
  assert.ok(!env.classes.has('intro-ready'));
  assert.equal(env.before.style.backgroundImage, '');
  assert.equal(env.after.style.backgroundImage, '');
  env.visible(true);
  assert.equal(env.frames.size, 0);
});

test('unavailable canvas keeps the original readable header', (t) => {
  const env = setup(t, { canvasAvailable: false });
  assert.equal(env.heading.nextElementSibling, env.after);
  assert.ok(!env.classes.has('intro-ready'));
  assert.equal(env.draws, 0);
  assert.equal(env.frames.size, 0);
  assert.equal(env.listeners.size, 0);
});

test('missing heading or sibling elements do not throw', (t) => {
  const noHeading = setup(t, { hasHeading: false });
  assert.ok(!noHeading.classes.has('intro-ready'));
  assert.equal(noHeading.draws, 0);

  const noSiblings = setup(t, { hasSiblings: false });
  assert.ok(noSiblings.classes.has('intro-ready'));
  assert.equal(noSiblings.draws, 1);
  noSiblings.intro.destroy();
  assert.ok(!noSiblings.classes.has('intro-ready'));
});

test('re-measures and redraws when web fonts finish loading unless destroyed', async (t) => {
  let resolveFonts;
  const fontsReady = new Promise((resolve) => {
    resolveFonts = resolve;
  });
  const env = setup(t, { reducedMotion: true, fontsReady });
  const initialWidth = env.canvas.width;
  assert.equal(env.draws, 1);

  env.setMeasuredWidth(16);
  resolveFonts();
  await fontsReady;

  assert.equal(env.draws, 2);
  assert.ok(env.canvas.width > initialWidth);

  let resolveDestroyedFonts;
  const destroyedFontsReady = new Promise((resolve) => {
    resolveDestroyedFonts = resolve;
  });
  const destroyedEnv = setup(t, {
    reducedMotion: true,
    fontsReady: destroyedFontsReady,
  });
  destroyedEnv.intro.destroy();
  resolveDestroyedFonts();
  await destroyedFontsReady;
  assert.equal(destroyedEnv.draws, 1);
});

test('batches canvas fillStyle updates by diagonal hue band', (t) => {
  const env = setup(t, { reducedMotion: true });
  assert.equal(env.draws, 1);
  assert.ok(env.context.fillStyleWrites > 0);
  assert.ok(env.context.fillStyleWrites <= 10);
});

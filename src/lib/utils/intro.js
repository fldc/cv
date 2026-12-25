import { PageHeaderAscii } from './ascii.js';

const COLORS = Array.from(
  { length: 30 },
  (_, index) => `hsl(${index * 12}, 100%, 50%)`
);

const SHAPE_LINES = PageHeaderAscii.split('\n');
const SHAPE_WIDTH = Math.max(...SHAPE_LINES.map((line) => line.length));
const SHAPE_HEIGHT = SHAPE_LINES.length;
const CELLS = [];

for (let y = 0; y < SHAPE_HEIGHT; y++) {
  const line = SHAPE_LINES[y];
  for (let x = 0; x < line.length; x++) {
    const char = line[x];
    if (char !== ' ') {
      CELLS.push({ char, x, y, diag: x + y });
    }
  }
}

CELLS.sort((a, b) => a.diag - b.diag || a.y - b.y);

export class Intro {
  #animationRef = null;
  #container;
  #before;
  #beforeLength = 0;
  #lastBeforeGradient = '';
  #after;
  #afterLength = 0;
  #lastAfterGradient = '';
  #motion;
  #visible = false;
  #destroyed = false;
  #cellWidth = 0;
  #cellHeight = 0;
  #drawX = new Int16Array(CELLS.length);
  #drawY = new Int16Array(CELLS.length);
  #ctx;
  #lastFrame = Date.now();
  #observer;

  constructor(container) {
    this.#container = container;
    this.#ctx = this.#setupCanvas(container);
    if (!this.#ctx) return;

    this.#draw();
    container.classList.add('intro-ready');
    this.#motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.#motion.addEventListener('change', this.#updateMotion);

    this.#observer = this.#observeVisibility(container);

    if (document.fonts?.ready) {
      document.fonts.ready.then(
        () => {
          if (this.#destroyed) return;
          this.#configureCanvas();
          this.#draw();
        },
        () => {}
      );
    }
  }

  destroy() {
    this.#destroyed = true;
    this.#cancelAnimation();
    this.#observer?.disconnect();
    this.#motion?.removeEventListener('change', this.#updateMotion);
    this.#container?.classList.remove('intro-ready');
    this.#ctx?.canvas.remove();
    if (this.#ctx) {
      if (this.#before) {
        this.#before.style.backgroundImage = '';
        this.#lastBeforeGradient = '';
      }
      if (this.#after) {
        this.#after.style.backgroundImage = '';
        this.#lastAfterGradient = '';
      }
    }
  }

  #cancelAnimation() {
    if (this.#animationRef !== null) {
      window.cancelAnimationFrame(this.#animationRef);
      this.#animationRef = null;
    }
  }

  #draw() {
    const ctx = this.#ctx;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    const offset = this.#lastFrame / 50;
    let lastColorIndex = -1;

    for (let i = 0; i < CELLS.length; i++) {
      const cell = CELLS[i];
      const colorIndex = Math.floor(((offset + cell.diag) % 360) / 12);

      if (colorIndex !== lastColorIndex) {
        lastColorIndex = colorIndex;
        ctx.fillStyle = COLORS[colorIndex];
      }

      ctx.fillText(cell.char, this.#drawX[i], this.#drawY[i]);
    }

    if (this.#before) {
      const gradient = this.#getGradient(offset, 0, this.#beforeLength);
      if (gradient !== this.#lastBeforeGradient) {
        this.#lastBeforeGradient = gradient;
        this.#before.style.backgroundImage = gradient;
      }
    }
    if (this.#after) {
      const gradient = this.#getGradient(
        offset,
        SHAPE_HEIGHT,
        this.#afterLength
      );
      if (gradient !== this.#lastAfterGradient) {
        this.#lastAfterGradient = gradient;
        this.#after.style.backgroundImage = gradient;
      }
    }
  }

  #getColor(offset, x, y) {
    return COLORS[Math.floor(((offset + x + y) % 360) / 12)];
  }

  #getGradient(offset, y, length) {
    const start = this.#getColor(offset, 0, y);
    const middle = this.#getColor(offset, length / 2, y);
    const end = this.#getColor(offset, length, y);

    return `linear-gradient(to left, ${end}, ${middle}, ${start})`;
  }

  #observeVisibility(node) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          this.#visible = entry.isIntersecting;
          this.#updateMotion();
        });
      },
      {
        rootMargin: '0px',
      }
    );

    observer.observe(node);

    return observer;
  }

  #updateMotion = () => {
    if (this.#destroyed || !this.#visible || this.#motion.matches) {
      this.#cancelAnimation();
    } else if (this.#animationRef === null) {
      this.#render();
    }
  };

  #render = () => {
    const now = Date.now();
    if (now - this.#lastFrame > 60) {
      this.#lastFrame = now;
      this.#draw();
    }

    this.#animationRef = window.requestAnimationFrame(this.#render);
  };

  #configureCanvas() {
    const parentElement = this.#container;
    const ctx = this.#ctx;
    const canvas = ctx.canvas;

    let font;

    if ('computedStyleMap' in parentElement) {
      // Chrome
      const styles = parentElement.computedStyleMap();

      font = ['font-weight', 'font-size', 'font-family'].map((key) =>
        styles.get(key)
      );
    } else {
      // Firefox
      const styles = window.getComputedStyle(parentElement);

      font = ['font-weight', 'font-size', 'font-family'].map((key) =>
        styles.getPropertyValue(key)
      );
    }

    font = font.join(' ');

    // Calculate width and height
    ctx.font = font;
    this.#cellWidth = Math.floor(ctx.measureText('0').width - 0.5);
    this.#cellHeight = Math.floor(this.#cellWidth * 1.4);

    for (let i = 0; i < CELLS.length; i++) {
      this.#drawX[i] = CELLS[i].x * this.#cellWidth;
      this.#drawY[i] = (CELLS[i].y + 1) * this.#cellHeight;
    }

    canvas.width = SHAPE_WIDTH * this.#cellWidth;
    canvas.height = SHAPE_HEIGHT * this.#cellHeight;

    // Context loses font settings after resizing canvas
    ctx.font = font;
    ctx.imageSmoothingEnabled = false;
  }

  #setupCanvas(parentElement) {
    const h1 = parentElement?.querySelector('h1');
    if (!h1) return null;

    this.#before = h1.previousElementSibling;
    this.#beforeLength = this.#before?.textContent.trim().length ?? 0;
    this.#after = h1.nextElementSibling;
    this.#afterLength = this.#after?.textContent.trim().length ?? 0;

    // Create canvas
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');

    // Get context
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    this.#ctx = ctx;
    this.#configureCanvas();

    h1.after(canvas);

    return ctx;
  }
}

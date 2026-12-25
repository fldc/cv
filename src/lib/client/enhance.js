import { reveal } from '#lib/actions/reveal.js';
import { Intro } from '#lib/utils/intro.js';

const cleanups = import.meta.hot ? [] : null;

const header = document.querySelector('header');
if (header) {
  const intro = new Intro(header);
  cleanups?.push(() => intro.destroy());
}

for (const el of document.querySelectorAll('.slide > .wrapper')) {
  const action = reveal(el);
  cleanups?.push(() => action.destroy());
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    for (const cleanup of cleanups) cleanup();
  });
}

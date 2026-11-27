import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import { enhancedImages } from '@sveltejs/enhanced-img';
import autoprefixer from 'autoprefixer';
import { defineConfig } from 'vite';
import svelteMd from 'vite-plugin-svelte-md';

function svelteMdWithMap() {
  const plugin = svelteMd();
  const originalHandler = plugin.transform.handler;

  return {
    ...plugin,
    transform: {
      ...plugin.transform,
      async handler(raw, id) {
        const result = await originalHandler(raw, id);
        if (typeof result === 'string') {
          return { code: result, map: { mappings: '' } };
        }
        return result;
      },
    },
  };
}

export default defineConfig({
  plugins: [
    svelteMdWithMap(),
    enhancedImages(),
    sveltekit({
      extensions: ['.svelte', '.md'],
      adapter: adapter({
        pages: 'build',
        assets: 'build',
        fallback: undefined,
        precompress: true,
        strict: true,
      }),
      prerender: {
        crawl: true,
        handleHttpError: ({ message }) => {
          throw new Error(message);
        },
      },
      preprocess: [vitePreprocess()],
    }),
  ],
  css: {
    postcss: {
      plugins: [autoprefixer()],
    },
  },
});

import { resolve } from 'node:path';
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import { enhancedImages } from '@sveltejs/enhanced-img';
import autoprefixer from 'autoprefixer';
import { build, defineConfig } from 'vite';
import svelteMd from 'vite-plugin-svelte-md';

function enhanceScriptPlugin() {
  const virtualId = 'virtual:enhance-script';
  const resolvedId = '\0' + virtualId;
  let isBuild = false;
  let bundlePromise;

  return {
    name: 'enhance-script',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    resolveId(id) {
      if (id === virtualId) return resolvedId;
    },
    async load(id) {
      if (id !== resolvedId) return;

      if (!isBuild) {
        return `export const enhanceScript = '<script type="module" src="/src/lib/client/enhance.js"></script>';`;
      }

      bundlePromise ??= build({
        configFile: false,
        logLevel: 'silent',
        build: {
          write: false,
          minify: true,
          target: 'es2022',
          rollupOptions: {
            input: resolve('src/lib/client/enhance.js'),
            output: {
              format: 'es',
              codeSplitting: false,
            },
          },
        },
      }).then((result) => {
        const output = Array.isArray(result) ? result[0] : result;
        const chunk = output.output.find((item) => item.type === 'chunk');
        return chunk.code.trim().replace(/<\/script/gi, '<\\/script');
      });

      const code = await bundlePromise;
      return `export const enhanceScript = ${JSON.stringify(`<script type="module">${code}</script>`)};`;
    },
  };
}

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
    enhanceScriptPlugin(),
    svelteMdWithMap(),
    enhancedImages(),
    sveltekit({
      extensions: ['.svelte', '.md'],
      inlineStyleThreshold: 10240,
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

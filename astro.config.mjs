// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://louis-rollet.github.io',
  integrations: [react(), sitemap()],
  trailingSlash: 'ignore',
  vite: {
    // Pre-bundle every island dependency up front: prevents Vite's
    // mid-session re-optimization ("504 Outdated Optimize Dep"), which left
    // islands with a stale jsx-dev-runtime ("jsxDEV is not a function").
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'three',
        'three/examples/jsm/loaders/GLTFLoader.js',
        'gsap',
      ],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
    },
  },
});

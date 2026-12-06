import adapter from '@sveltejs/adapter-vercel'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'

/** @type {import('@sveltejs/kit').Config} */
const config = {
  // Consult https://svelte.dev/docs/kit/integrations
  // for more information about preprocessors
  preprocess: vitePreprocess({ script: true, style: true }),

  kit: {
    // deployed on Vercel; options: https://svelte.dev/docs/kit/adapter-vercel
    adapter: adapter(),
  },
}

export default config

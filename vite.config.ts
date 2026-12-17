import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	build: { sourcemap: false },
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			// SvelteKit 3 ships `#lib` as the package-imports convention, but the
			// bundler and the type checker still need a real alias.
			alias: { '#lib': 'src/lib' },
			csrf: {
				trustedOrigins: [
					'https://earnvalley.xyz',
					'https://www.earnvalley.xyz',
					'https://gridfarm.kenstaana503.workers.dev',
					'https://gridfarm-admin.kenstaana503.workers.dev'
				]
			},
			adapter: adapter()
		})
	]
});

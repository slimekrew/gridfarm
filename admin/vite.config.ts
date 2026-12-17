import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const sharedLib = fileURLToPath(new URL('../src/lib', import.meta.url));

export default defineConfig({
	build: { sourcemap: false },
	server: {
		fs: {
			allow: [fileURLToPath(new URL('..', import.meta.url))]
		}
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			alias: { '#lib': sharedLib },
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

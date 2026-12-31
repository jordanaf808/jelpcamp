// ESLint finds bugs; Prettier owns formatting. js/recommended has no formatting
// rules, so the two never disagree and no eslint-config-prettier is needed.
const {defineConfig, globalIgnores} = require('eslint/config')
const js = require('@eslint/js')
const globals = require('globals')

module.exports = defineConfig([
	// Google's Maps loader, kept exactly as Google publishes it. And three.js,
	// minified into public/vendor/ by the postinstall script: ES modules, which
	// the browser-script rules below would refuse to parse.
	globalIgnores(['public/js/gmapLoader.js', 'public/vendor/']),
	// An exported design bundle, kept exactly as the design tool wrote it.
	globalIgnores(['docs/wandur-design-modernization/']),
	{
		files: ['**/*.{js,mjs}'],
		plugins: {js},
		extends: ['js/recommended'],
		languageOptions: {sourceType: 'commonjs', globals: globals.node},
		rules: {
			// Not in js/recommended. Catches a name used above its definition, such
			// as a const read before its line runs. The repo had no such use when
			// this was switched on, so it guards new code and changes none.
			'no-use-before-define': 'error',
		},
	},
	{
		// Browser scripts, loaded with <script src>. Not modules, so their
		// top-level names are globals, and so are the libraries the views load
		// from CDNs before them: Google Maps and Mapbox GL.
		files: ['public/js/**/*.js'],
		languageOptions: {
			sourceType: 'script',
			globals: {
				...globals.browser,
				google: 'readonly',
				mapboxgl: 'readonly',
			},
		},
	},
	{
		// Browser ES modules, loaded with import() by a browser script: the
		// hero's campsite scene, which wandurCampsite.js imports.
		files: ['public/js/**/*.mjs'],
		languageOptions: {sourceType: 'module', globals: globals.browser},
	},
])

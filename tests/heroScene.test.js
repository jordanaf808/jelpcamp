// Pins the list pages' scene hero (views/partials/landingHero.ejs, on the
// index and the search results; the plan is docs/hero-3d-model/plan.md): the
// element, its two scripts, the modules it imports, and what a pin does. The
// scene itself needs WebGL, so a browser checks the rest.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const request = require('supertest')
const nock = require('nock')
const setup = require('./setup')
const list = require('./fixtures/ridb-facilities-list-full.json')

const RIDB = 'https://ridb.recreation.gov'

let app
// Each list page's HTML, by path.
const pages = {}

test.before(async () => {
	;({app} = await setup.start())
	nock.disableNetConnect()
	nock.enableNetConnect('127.0.0.1')
	nock(RIDB).get('/api/v1/facilities').query(true).times(2).reply(200, list)
	for (const path of [
		'/campsites',
		'/campsites/search?search=lake&state=OR&limit=10',
	]) {
		const res = await request(app).get(path)
		assert.strictEqual(res.status, 200, path)
		pages[path] = res.text
	}
})

test.after(async () => {
	nock.cleanAll()
	nock.enableNetConnect()
	await setup.stop()
})

const sceneTag = (html, path) => {
	const tag = html.match(/<wandur-campsite\b[^>]*>/)
	assert.ok(tag, `${path}: the page should have <wandur-campsite>`)
	return tag[0]
}

const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1]

test('each list page has the scene element once, and loads its scripts once from this site, deferred', () => {
	const count = (html, pattern) => (html.match(pattern) ?? []).length
	for (const [path, html] of Object.entries(pages)) {
		assert.strictEqual(count(html, /<wandur-campsite\b/g), 1, path)
		assert.match(html, /<header class="[^"]*\blanding-hero--scene\b/, path)
		const tag = sceneTag(html, path)
		for (const name of ['data-three-src', 'data-scene-src']) {
			assert.match(
				attr(tag, name) ?? '',
				/^\/[^/]/,
				`${path}: ${name}: a path on this site`,
			)
		}
		for (const file of ['wandurCampsite', 'heroSearch']) {
			assert.strictEqual(
				count(
					html,
					new RegExp(`<script src="/js/${file}\\.js" defer></script>`, 'g'),
				),
				1,
				`${path}: ${file}`,
			)
		}
	}
})

// The still is what visitors see without the live scene, and until it loads.
// A phone (below 900px) matches no source, so it never downloads the still.
test('the scene holds a still, offered only from 900px, and each still is served', async () => {
	for (const [path, html] of Object.entries(pages)) {
		const scene = html.match(/<wandur-campsite\b[\s\S]*?<\/wandur-campsite>/)
		assert.ok(scene, `${path}: the scene element should have children`)
		const source = scene[0].match(/<source\b[^>]*>/)?.[0] ?? ''
		assert.match(source, /\bmedia="\(min-width: 900px\)"/, path)
		const urls = [...source.matchAll(/(\/images\/[^\s",]+)\s+\d+w/g)].map(
			([, url]) => url,
		)
		assert.notStrictEqual(
			urls.length,
			0,
			`${path}: the source should list stills`,
		)
		for (const url of urls) {
			const res = await request(app).get(url)
			assert.strictEqual(res.status, 200, url)
			assert.strictEqual(res.headers['content-type'], 'image/webp', url)
		}
		assert.match(scene[0], /<img\b[^>]*\bsrc="data:image\/gif;/, path)
	}
})

// The element import()s these, so no <script> tag names them and
// tests/csp.test.js never sees them. A module that 404s, or comes back with a
// type the browser won't run, leaves the hero without its scene, silently.
test('every module the scene imports is served as JavaScript', async () => {
	// Both pages render the same partial, so the index's tag stands for both.
	const tag = sceneTag(pages['/campsites'], '/campsites')
	const queue = [attr(tag, 'data-three-src'), attr(tag, 'data-scene-src')]
	const seen = new Set()
	while (queue.length) {
		const path = queue.shift()
		if (seen.has(path)) continue
		seen.add(path)
		const res = await request(app).get(path).buffer(true)
		assert.strictEqual(res.status, 200, path)
		assert.match(res.headers['content-type'], /javascript/, path)
		const source = res.text ?? res.body.toString()
		// `from './x.js'`, a bare `import './x.js'`, and `import('./x.js')`.
		// Only relative module paths, the only kind these modules use: a
		// looser match finds strings inside minified three.js.
		const imports = /\b(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+\.m?js)["']/g
		for (const [, spec] of source.matchAll(imports)) {
			queue.push(new URL(spec, `http://site${path}`).pathname)
		}
	}
	// three.module.js imports it: proof the minified build kept the import,
	// and that the search above read minified code.
	assert.ok(seen.has('/vendor/three/three.core.js'), [...seen].join(', '))
})

// The pin hint went with the pins' toggle: a pin now runs the search itself.
test('the hero has no pin hint', () => {
	for (const [path, html] of Object.entries(pages)) {
		assert.doesNotMatch(
			html,
			/landing-hero__hint|Pick a spot in the scene/,
			path,
		)
	}
})

// Runs heroSearch.js against a stand-in page: the scene, the Activity select
// and its form. A pin's click (or Enter or Space on a focused pin) fires
// `wandur-activity`; the script must set the select and submit the form the
// way the Search button does, so the form's own submit handling still runs.
// Like a real <select>, the stand-in reads '' after it is set to a value none
// of its options has.
const runHeroSearch = (options) => {
	const listeners = {}
	const form = {
		submits: 0,
		requestSubmit() {
			this.submits++
		},
		submit() {
			throw new Error('submit() skips validation and submit events')
		},
	}
	let selected = ''
	const activity = {
		get value() {
			return selected
		},
		set value(next) {
			selected = options.includes(next) ? next : ''
		},
		form,
	}
	const document = {
		querySelector: (selector) => (selector === 'wandur-campsite' ? {} : null),
		getElementById: (id) => (id === 'search-activities' ? activity : null),
		addEventListener: (type, listener) => {
			listeners[type] = listener
		},
	}
	const source = fs.readFileSync(
		path.join(__dirname, '../public/js/heroSearch.js'),
		'utf8',
	)
	vm.runInNewContext(source, {document})
	return {listeners, activity, form}
}

test('a pin sets the Activity and submits the search form', () => {
	const {listeners, activity, form} = runHeroSearch(['', '9', '14'])
	assert.strictEqual(typeof listeners['wandur-activity'], 'function')
	listeners['wandur-activity']({detail: {value: '9', label: 'Camping'}})
	assert.strictEqual(activity.value, '9')
	assert.strictEqual(form.submits, 1)

	// The same pin again is a second search, not a toggle back to no activity.
	listeners['wandur-activity']({detail: {value: '9', label: 'Camping'}})
	assert.strictEqual(activity.value, '9')
	assert.strictEqual(form.submits, 2)
})

test('a pin whose value the Activity select lacks submits nothing', () => {
	const {listeners, activity, form} = runHeroSearch(['', '14'])
	listeners['wandur-activity']({detail: {value: '9', label: 'Camping'}})
	assert.strictEqual(activity.value, '')
	assert.strictEqual(form.submits, 0)
})

// The guard above keeps a missing option from running an unfiltered search,
// but the pin would then do nothing. Every pin needs its option.
test("every pin's value is an option of the Activity select", async () => {
	const res = await request(app).get('/js/wandurCampsite.js')
	assert.strictEqual(res.status, 200)
	const pins = res.text.match(/const PINS = \[([\s\S]*?)\n\t\]/)
	assert.ok(pins, 'wandurCampsite.js should define PINS')
	const values = [...pins[1].matchAll(/\bvalue: '([^']+)'/g)].map(([, v]) => v)
	assert.strictEqual(values.length, 5, values.join(', '))

	for (const [path, html] of Object.entries(pages)) {
		const select = html.match(
			/<select\b[^>]*id="search-activities"[^>]*>([\s\S]*?)<\/select>/,
		)
		assert.ok(select, `${path}: the hero form should have the Activity select`)
		const options = new Set(
			[...select[1].matchAll(/<option value="([^"]*)"/g)].map(([, v]) => v),
		)
		for (const value of values) {
			assert.ok(options.has(value), `${path}: no <option value="${value}">`)
		}
	}
})

test('the pins are plain buttons, with no pressed state', async () => {
	const res = await request(app).get('/js/wandurCampsite.js')
	assert.strictEqual(res.status, 200)
	assert.doesNotMatch(res.text, /aria-pressed|observedAttributes/)
})

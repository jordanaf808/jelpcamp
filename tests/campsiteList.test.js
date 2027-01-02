// Pins the list pages' requests to RIDB, and / sending visitors to the list.
//
// The index and search ask RIDB for full records (full: true), which carry the
// photos, address and parent rec area the cards show.
//
// RIDB responses are cached per process, so each request here differs from
// the others in its query.
const test = require('node:test')
const assert = require('node:assert')
const request = require('supertest')
const nock = require('nock')
const setup = require('./setup')
const list = require('./fixtures/ridb-facilities-list-full.json')

const RIDB = 'https://ridb.recreation.gov'

let app

test.before(async () => {
	;({app} = await setup.start())
	nock.disableNetConnect()
	nock.enableNetConnect('127.0.0.1')
})

test.after(async () => {
	nock.cleanAll()
	nock.enableNetConnect()
	await setup.stop()
})

const get = (path) => request(app).get(path).timeout(5000)

test('/ redirects to /campsites', async () => {
	const res = await get('/')
	assert.strictEqual(res.status, 302)
	assert.strictEqual(res.headers.location, '/campsites')
})

test('the index asks RIDB for full records and lists each facility it can map', async () => {
	const ridb = nock(RIDB)
		.get('/api/v1/facilities')
		.query({activity: '9', limit: '25', full: 'true', sort: 'Date'})
		.reply(200, list)

	const res = await get('/campsites')
	assert.strictEqual(res.status, 200)
	assert.ok(ridb.isDone(), `requests never made: ${ridb.pendingMocks()}`)

	for (const id of ['233115', '900001', '900002']) {
		assert.ok(
			res.text.includes(`/campsites/show/${id}`),
			`the page should link facility ${id}`,
		)
	}
	// No coordinates, so mutateData leaves it out.
	assert.ok(!res.text.includes('/campsites/show/900003'))
})

test('the search asks RIDB for full records', async () => {
	const ridb = nock(RIDB)
		.get('/api/v1/facilities')
		.query({
			query: 'lake',
			state: 'OR',
			limit: '10',
			sort: 'Date',
			full: 'true',
		})
		.reply(200, list)

	const res = await get('/campsites/search?search=lake&state=OR&limit=10')
	assert.strictEqual(res.status, 200)
	assert.ok(ridb.isDone(), `requests never made: ${ridb.pendingMocks()}`)
})

// A search with Limit results unchosen sends limit= empty. RIDB answers a
// missing or empty limit with up to 1000 full records, which timed out for
// hiking. Only the form's own options pass; anything else becomes 25.
for (const [name, limit] of [
	['an empty limit', ''],
	['a limit that is not an option', '1000'],
	['a missing limit', undefined],
	['a repeated limit', ['10', '50']],
]) {
	test(`the search sends RIDB limit 25 for ${name}`, async () => {
		const query = `limit-${[limit ?? 'missing'].flat().join('-')}`
		const ridb = nock(RIDB)
			.get('/api/v1/facilities')
			.query({query, activity: '14', limit: '25', sort: 'Date', full: 'true'})
			.reply(200, list)

		const params = new URLSearchParams({search: query, activities: '14'})
		for (const value of [limit ?? []].flat()) params.append('limit', value)
		const res = await get(`/campsites/search?${params}`)
		assert.strictEqual(res.status, 200)
		assert.ok(ridb.isDone(), `requests never made: ${ridb.pendingMocks()}`)
		// The form marks the limit the search used.
		assert.match(res.text, /<option value="25" selected>/)
	})
}

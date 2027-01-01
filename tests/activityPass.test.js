// Pins the pages for an Activity Pass, a facility whose RIDB id has letters.
//
// The fixture is a real response, stored as received:
// GET /facilities/AP25987?full=true, captured 2027-01-01.
//
// Campsite.id was a Number, so a lookup by "AP25987" threw a cast error and
// the page was a 500. The map payload was lower-cased whole, so a popup linked
// to /campsites/show/ap25987, which RIDB answers with an empty record.
const test = require('node:test')
const assert = require('node:assert')
const request = require('supertest')
const nock = require('nock')
const setup = require('./setup')
const Campsite = require('../models/campsite')
const User = require('../models/user')
const facility = require('./fixtures/ridb-facility-AP25987-full.json')

const RIDB = 'https://ridb.recreation.gov'

let app

test.before(async () => {
	process.env.MAPBOX_API_KEY = 'test-mapbox-token'
	;({app} = await setup.start())
	nock.disableNetConnect()
	nock.enableNetConnect('127.0.0.1')
})

test.after(async () => {
	nock.cleanAll()
	nock.enableNetConnect()
	await setup.stop()
})

test('an Activity Pass page returns 200 and stores the id as sent', async () => {
	nock(RIDB)
		.get('/api/v1/facilities/AP25987')
		.query({full: 'true'})
		.reply(200, facility)

	const res = await request(app).get('/campsites/show/AP25987')
	assert.strictEqual(res.status, 200)
	assert.ok(res.text.includes(facility.FacilityName))

	const stored = await Campsite.findOne({id: 'AP25987'}).lean()
	assert.ok(stored, 'the campsite was not stored under AP25987')
})

// The comment and favorite routes look the campsite up by the id in the URL,
// as the show page does.
const storedActivityPass = async () => {
	await Campsite.updateOne(
		{id: 'AP25987'},
		{
			$setOnInsert: {
				name: facility.FacilityName,
				geometry: facility.GEOJSON,
			},
		},
		{upsert: true},
	)
	return Campsite.findOne({id: 'AP25987'})
}

const logIn = async (username) => {
	const agent = request.agent(app)
	const res = await agent
		.post('/register')
		.type('form')
		.send({username, password: `${username}-pw`})
	assert.strictEqual(res.headers.location, '/campsites', 'registration failed')
	return {agent, user: await User.findOne({username})}
}

test('a comment on an Activity Pass is saved to it', async () => {
	const campsite = await storedActivityPass()
	const {agent} = await logIn('pass-commenter')

	const res = await agent
		.post('/campsites/AP25987/comments')
		.type('form')
		.send({'comment[text]': 'A comment on a day use pass.'})

	assert.strictEqual(res.status, 302)
	assert.strictEqual(res.headers.location, '/campsites/show/AP25987')
	const {comments} = await Campsite.findById(campsite._id)
	assert.strictEqual(comments.length, 1)
})

test('an Activity Pass can be added to favorites', async () => {
	const campsite = await storedActivityPass()
	const {agent, user} = await logIn('pass-favoriter')

	const res = await agent.post(`/user/${user._id}/AP25987`)

	assert.strictEqual(res.status, 302)
	assert.strictEqual(res.headers.location, '/campsites/show/AP25987')
	const {favorites} = await User.findById(user._id)
	assert.deepStrictEqual(favorites.map(String), [String(campsite._id)])
})

const ENTITIES = {'&#34;': '"', '&#39;': "'", '&lt;': '<', '&gt;': '>'}
const unescape = (value) =>
	value
		.replace(/&#34;|&#39;|&lt;|&gt;/g, (entity) => ENTITIES[entity])
		.replace(/&amp;/g, '&')

const mapCampsites = (html) => {
	const [, json] = html.match(/\bdata-campsites='([^']*)'/)
	return JSON.parse(unescape(json))
}

// map.js links the popup to /campsites/show/<properties.id>. It reads the id
// from properties because Mapbox drops a feature's top-level id unless it is
// a number, which "AP25987" is not.
test("a search result's map popup links to the uppercase id", async () => {
	nock(RIDB)
		.get('/api/v1/facilities')
		.query(true)
		.reply(200, {
			RECDATA: [facility],
			METADATA: {RESULTS: {CURRENT_COUNT: 1, TOTAL_COUNT: 1}},
		})

	const res = await request(app).get('/campsites/search?search=wheatland')
	assert.strictEqual(res.status, 200)

	const [feature] = mapCampsites(res.text).features
	assert.strictEqual(feature.properties.id, 'AP25987')
	assert.strictEqual(feature.properties.title, facility.FacilityName)
})

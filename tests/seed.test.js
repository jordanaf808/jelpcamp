// Pins scripts/seed.js: its host guard, the data it writes, and that a second
// run writes nothing new.
const test = require('node:test')
const assert = require('node:assert')
const mongoose = require('mongoose')
const request = require('supertest')
const setup = require('./setup')
const User = require('../models/user')
const Campsite = require('../models/campsite')
const Comment = require('../models/comment')
const {
	seed,
	isLocalMongoUri,
	CONNECT_OPTIONS,
	DEMO_USERNAME,
	DEMO_PASSWORD,
} = require('../scripts/seed')

let app
let uri

test.before(async () => {
	;({app, uri} = await setup.start())
	await setup.resetDb()
})

test.after(async () => {
	await setup.stop()
})

const snapshot = async () => {
	const [users, campsites, comments] = await Promise.all([
		User.find().sort({_id: 1}).lean(),
		Campsite.find().sort({_id: 1}).lean(),
		Comment.find().sort({_id: 1}).lean(),
	])
	return {users, campsites, comments}
}

const counts = (created, existing) => ({created, existing})

test('the host guard accepts one local host', () => {
	const accepted = [
		uri,
		'mongodb://localhost',
		'mongodb://localhost:27017/wandur',
		'mongodb://127.0.0.1:27017/wandur?directConnection=true',
		'mongodb://LocalHost/wandur',
		'mongodb://user:pw@localhost:27017/wandur',
		// Both connect to this one host only: CONNECT_OPTIONS overrides them.
		'mongodb://localhost:27017/wandur?replicaSet=rs0',
		'mongodb://localhost:27017/wandur?directConnection=false',
	]
	for (const u of accepted) assert.strictEqual(isLocalMongoUri(u), true, u)
})

test('the host guard refuses every other URI', () => {
	const refused = [
		undefined,
		'',
		'localhost',
		'http://localhost:27017',
		'mongodb+srv://localhost/wandur',
		'mongodb://localhost.evil.com/wandur',
		'mongodb://127.0.0.1.evil.com/wandur',
		'mongodb://evil.com/localhost',
		'mongodb://evil.com/?appName=localhost',
		'mongodb://localhost@evil.com/wandur',
		'mongodb://localhost,evil.com/wandur',
		'mongodb://localhost:27017,127.0.0.1:27018/wandur?replicaSet=rs0',
		'mongodb://127.0.0.2/wandur',
		'mongodb://[::1]:27017/wandur',
		'mongodb://localhost:abc/wandur',
		'mongodb://localhost:27017:1/wandur',
		'mongodb:///wandur',
		'mongodb://localhost:27017/wandur?proxyHost=evil.com',
		'mongodb://localhost?proxyHost=evil.com&proxyPort=1080',
		'mongodb://localhost/wandur?ProxyPort=1080',
	]
	for (const u of refused) assert.strictEqual(isLocalMongoUri(u), false, u)
})

test('the connect options keep the driver on the one host in the URI', () => {
	for (const u of [
		'mongodb://localhost:27017/wandur?replicaSet=rs0',
		'mongodb://localhost:27017/wandur?directConnection=false',
		'mongodb://localhost:27017/wandur?replicaSet=rs0&directConnection=false',
	]) {
		// The constructor only parses: it opens no connection.
		const {options} = new mongoose.mongo.MongoClient(u, CONNECT_OPTIONS)
		assert.strictEqual(options.directConnection, true, u)
		assert.deepStrictEqual(options.hosts.map(String), ['localhost:27017'], u)
	}
})

test('the seed refuses a connection to a host that is not local', async (t) => {
	t.mock.property(mongoose.connection, 'host', 'db.example.com')
	await assert.rejects(seed(), /refusing to seed a database on host/)
	t.mock.restoreAll()
	assert.strictEqual(await User.countDocuments(), 0)
	assert.strictEqual(await Campsite.countDocuments(), 0)
})

test('the seed creates the demo user, campsites, comments and favorites', async () => {
	assert.deepStrictEqual(await seed(), {
		users: counts(1, 0),
		campsites: counts(3, 0),
		comments: counts(3, 0),
		favorites: counts(2, 0),
	})

	const users = await User.find()
	assert.strictEqual(users.length, 1)
	const [elmer] = users
	assert.strictEqual(elmer.username, DEMO_USERNAME)

	const campsites = await Campsite.find().sort({id: 1})
	assert.deepStrictEqual(
		campsites.map((c) => String(c.id)),
		['232447', '233115', '257040'],
	)
	const byId = (id) => campsites.find((c) => String(c.id) === id)
	const union = byId('233115')
	assert.strictEqual(union.name, 'UNION CREEK CAMPGROUND')
	assert.strictEqual(union.state, 'OR')
	assert.strictEqual(union.recAreaName, 'Wallowa Whitman National Forest')
	assert.deepStrictEqual(union.geometry.COORDINATES, [-118.0107, 44.4149])
	assert.strictEqual(union.comments.length, 2)
	assert.strictEqual(byId('232447').comments.length, 1)

	const comments = await Comment.find()
	assert.strictEqual(comments.length, 3)
	for (const comment of comments) {
		assert.strictEqual(String(comment.author.id), String(elmer._id))
		assert.strictEqual(comment.author.username, DEMO_USERNAME)
	}
	const linked = campsites.flatMap((c) => c.comments.map(String)).sort()
	assert.deepStrictEqual(linked, comments.map((c) => String(c._id)).sort())

	assert.deepStrictEqual(
		elmer.favorites.map(String).sort(),
		[byId('232447'), byId('257040')].map((c) => String(c._id)).sort(),
	)
})

test('the demo user logs in through the login route', async () => {
	const res = await request(app)
		.post('/login')
		.type('form')
		.send({username: DEMO_USERNAME, password: DEMO_PASSWORD})
	assert.strictEqual(res.status, 302)
	assert.strictEqual(res.headers.location, '/campsites')
})

test('a second run leaves the same data as the first', async () => {
	const before = await snapshot()
	assert.deepStrictEqual(await seed(), {
		users: counts(0, 1),
		campsites: counts(0, 3),
		comments: counts(0, 3),
		favorites: counts(0, 2),
	})
	const after = await snapshot()
	assert.strictEqual(after.users.length, 1)
	assert.strictEqual(after.campsites.length, 3)
	assert.strictEqual(after.comments.length, 3)
	assert.deepStrictEqual(after, before)
})

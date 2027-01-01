// Pins scripts/seed.js: its host guard, the data it writes, and that a second
// run writes nothing new.
const test = require('node:test')
const assert = require('node:assert')
const request = require('supertest')
const setup = require('./setup')
const User = require('../models/user')
const Campsite = require('../models/campsite')
const Comment = require('../models/comment')
const {
	seed,
	isLocalMongoUri,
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

test('the host guard accepts local URIs', () => {
	const accepted = [
		uri,
		'mongodb://localhost',
		'mongodb://localhost:27017/wandur',
		'mongodb://127.0.0.1:27017/wandur?directConnection=true',
		'mongodb://LocalHost/wandur',
		'mongodb://user:pw@localhost:27017/wandur',
		'mongodb://localhost:27017,127.0.0.1:27018/wandur?replicaSet=rs0',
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
		'mongodb://evil.com:27017,localhost:27017/wandur',
		'mongodb://127.0.0.2/wandur',
		'mongodb://[::1]:27017/wandur',
		'mongodb://localhost:abc/wandur',
		'mongodb://localhost:27017:1/wandur',
		'mongodb:///wandur',
	]
	for (const u of refused) assert.strictEqual(isLocalMongoUri(u), false, u)
})

test('the seed creates the demo user, campsites, comments and favorites', async () => {
	const result = await seed()
	assert.deepStrictEqual(result, {
		user: DEMO_USERNAME,
		campsites: 3,
		comments: 3,
		favorites: 2,
	})

	const users = await User.find()
	assert.strictEqual(users.length, 1)
	const [elmer] = users
	assert.strictEqual(elmer.username, DEMO_USERNAME)

	const campsites = await Campsite.find().sort({id: 1})
	assert.deepStrictEqual(
		campsites.map((c) => String(c.id)),
		['233115', '900001', '900002'],
	)
	const union = campsites.find((c) => String(c.id) === '233115')
	assert.strictEqual(union.name, 'UNION CREEK CAMPGROUND')
	assert.strictEqual(union.state, 'OR')
	assert.strictEqual(union.recAreaName, 'Wallowa Whitman National Forest')
	assert.deepStrictEqual(union.geometry.COORDINATES, [-118.0107, 44.4149])
	assert.strictEqual(union.comments.length, 2)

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
		campsites
			.filter((c) => ['233115', '900001'].includes(String(c.id)))
			.map((c) => String(c._id))
			.sort(),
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
	await seed()
	const after = await snapshot()
	assert.strictEqual(after.users.length, 1)
	assert.strictEqual(after.campsites.length, 3)
	assert.strictEqual(after.comments.length, 3)
	assert.deepStrictEqual(after, before)
})

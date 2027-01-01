// Pins scripts/migrate-campsite-ids.js, the one-off that turns numeric
// Campsite ids into strings. It runs only against this file's in-memory
// server: every call checks the live connection first.
const test = require('node:test')
const assert = require('node:assert')
const path = require('node:path')
const {execFile} = require('node:child_process')
const {promisify} = require('node:util')
const mongoose = require('mongoose')
const setup = require('./setup')
const {assertEphemeralDb} = require('./helpers/assertEphemeralDb')
const Campsite = require('../models/campsite')
const {migrateCampsiteIds} = require('../scripts/migrate-campsite-ids')

const SCRIPT = path.join(__dirname, '..', 'scripts', 'migrate-campsite-ids.js')
const geometry = {TYPE: 'Point', COORDINATES: [-118.0107, 44.4149]}

let uri

test.before(async () => {
	;({uri} = await setup.start())
})

test.beforeEach(() => setup.resetDb())

test.after(() => setup.stop())

const migrate = () => {
	assertEphemeralDb()
	return migrateCampsiteIds(mongoose.connection.db)
}

// Raw inserts, so the ids are stored as given and not cast by the schema.
// A Double is what a Number path wrote; the driver sends small integers as
// int32. Both are numbers to $type.
const insertOldCampsites = () =>
	Campsite.collection.insertMany([
		{name: 'Union Creek', id: 233115, geometry},
		{name: 'Double', id: new mongoose.mongo.Double(257040), geometry},
		{name: 'Already a string', id: 'AP25987', geometry},
	])

const storedIds = async () =>
	(await Campsite.collection.find({}, {sort: {name: 1}}).toArray()).map(
		({name, id}) => ({name, id}),
	)

test('numeric ids become strings, and the count says how many', async () => {
	await insertOldCampsites()

	const {changed, duplicates} = await migrate()

	assert.strictEqual(changed, 2)
	assert.deepStrictEqual(duplicates, [])
	assert.deepStrictEqual(await storedIds(), [
		{name: 'Already a string', id: 'AP25987'},
		{name: 'Double', id: '257040'},
		{name: 'Union Creek', id: '233115'},
	])
	// The schema finds them again.
	assert.ok(await Campsite.findOne({id: '257040'}))
})

test('a second run changes nothing', async () => {
	await insertOldCampsites()
	await migrate()
	const before = await Campsite.collection.find().toArray()

	const {changed} = await migrate()

	assert.strictEqual(changed, 0)
	assert.deepStrictEqual(await Campsite.collection.find().toArray(), before)
})

// A visit between the deploy and the migration finds no string id and
// creates a second document for the same facility.
test('an id on two or more documents is listed', async () => {
	await Campsite.collection.insertMany([
		{name: 'Before the deploy', id: 233115, geometry},
		{name: 'In the window', id: '233115', geometry},
		{name: 'Another', id: 1, geometry},
		{name: 'Another, in the window', id: '1', geometry},
		{name: 'And again', id: '1', geometry},
		{name: 'Alone', id: 257040, geometry},
	])

	const {changed, duplicates} = await migrate()

	assert.strictEqual(changed, 3)
	assert.deepStrictEqual(duplicates, [
		{id: '1', count: 3},
		{id: '233115', count: 2},
	])
})

const run = (env) =>
	promisify(execFile)(process.execPath, [SCRIPT], {env}).then(
		(result) => ({code: 0, ...result}),
		(error) => error,
	)

test('the CLI prints the count and the duplicates', async () => {
	await Campsite.collection.insertMany([
		{name: 'Old', id: 233115, geometry},
		{name: 'New', id: '233115', geometry},
	])
	assertEphemeralDb()

	const {code, stdout} = await run({PATH: process.env.PATH, MONGO_URI: uri})

	assert.strictEqual(code, 0)
	assert.match(
		stdout,
		/^Campsites whose id changed from a number to a string: 1$/m,
	)
	assert.match(stdout, /^ {2}233115: 2$/m)
})

test('the CLI refuses to run without MONGO_URI', async () => {
	const {code, stderr} = await run({PATH: process.env.PATH})

	assert.strictEqual(code, 1)
	assert.match(stderr, /Set MONGO_URI/)
})

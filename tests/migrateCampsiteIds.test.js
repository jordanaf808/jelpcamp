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
const {
	planCampsiteIds,
	migrateCampsiteIds,
} = require('../scripts/migrate-campsite-ids')

const SCRIPT = path.join(__dirname, '..', 'scripts', 'migrate-campsite-ids.js')
const geometry = {TYPE: 'Point', COORDINATES: [-118.0107, 44.4149]}

let uri

test.before(async () => {
	;({uri} = await setup.start())
})

test.beforeEach(() => setup.resetDb())

test.after(() => setup.stop())

const db = () => {
	assertEphemeralDb()
	return mongoose.connection.db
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

const allCampsites = () =>
	Campsite.collection.find({}, {sort: {_id: 1}}).toArray()

const storedIds = async () =>
	(await Campsite.collection.find({}, {sort: {name: 1}}).toArray()).map(
		({name, id}) => ({name, id}),
	)

test('numeric ids become strings, and the count says how many', async () => {
	await insertOldCampsites()

	const {changed, duplicates} = await migrateCampsiteIds(db())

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
	await migrateCampsiteIds(db())
	const before = await allCampsites()

	const {changed} = await migrateCampsiteIds(db())

	assert.strictEqual(changed, 0)
	assert.deepStrictEqual(await allCampsites(), before)
})

// A visit between the deploy and the migration finds no string id and
// creates a second document for the same facility.
const insertWindowDuplicates = async () => {
	const oldComments = [new mongoose.Types.ObjectId()]
	// Saved before createdAt existed, so it has none.
	const old = {
		_id: mongoose.Types.ObjectId.createFromTime(
			Date.parse('2021-07-04T18:30:00Z') / 1000,
		),
		name: 'Before the deploy',
		id: 233115,
		geometry,
		comments: oldComments,
	}
	const copy = {
		_id: new mongoose.Types.ObjectId(),
		name: 'In the window',
		id: '233115',
		geometry,
		comments: [],
		createdAt: new Date('2027-01-02T09:00:00Z'),
	}
	await Campsite.collection.insertMany([
		old,
		copy,
		{name: 'Alone', id: 257040, geometry},
	])
	return {old, copy}
}

test('each duplicate lists its copies with _id, comments and creation time', async () => {
	const {old, copy} = await insertWindowDuplicates()
	await Campsite.collection.insertMany([
		{name: 'Another', id: 1, geometry},
		{name: 'Another, in the window', id: '1', geometry},
		{name: 'And again', id: '1', geometry},
	])

	const {changed, duplicates} = await migrateCampsiteIds(db())

	assert.strictEqual(changed, 3)
	assert.deepStrictEqual(
		duplicates.map(({id, documents}) => [id, documents.length]),
		[
			['1', 3],
			['233115', 2],
		],
	)
	assert.deepStrictEqual(duplicates[1].documents, [
		{
			_id: old._id,
			comments: 1,
			createdAt: old._id.getTimestamp(),
			createdFrom: '_id',
		},
		{
			_id: copy._id,
			comments: 0,
			createdAt: copy.createdAt,
			createdFrom: 'createdAt',
		},
	])
})

test('the plan counts numeric ids and the duplicates to come, and writes nothing', async () => {
	const {old} = await insertWindowDuplicates()
	const before = await allCampsites()

	const {numeric, duplicates} = await planCampsiteIds(db())

	// 233115 is still a number on one copy and a string on the other.
	assert.strictEqual(numeric, 2)
	assert.deepStrictEqual(
		duplicates.map(({id, documents}) => [id, documents.length]),
		[['233115', 2]],
	)
	assert.deepStrictEqual(duplicates[0].documents[0]._id, old._id)
	assert.deepStrictEqual(await allCampsites(), before)
})

const run = (args, env) =>
	promisify(execFile)(process.execPath, [SCRIPT, ...args], {env}).then(
		(result) => ({code: 0, ...result}),
		(error) => error,
	)

const inMemory = () => {
	assertEphemeralDb()
	return {PATH: process.env.PATH, MONGO_URI: uri}
}

test('without --yes the CLI is a dry run: it reports and writes nothing', async () => {
	const {old, copy} = await insertWindowDuplicates()
	const before = await allCampsites()

	const {code, stdout} = await run([], inMemory())

	assert.strictEqual(code, 0)
	const {hostname, port} = new URL(uri)
	assert.match(
		stdout,
		new RegExp(`^Database: ${setup.TEST_DB} on ${hostname}:${port}$`, 'm'),
	)
	assert.ok(!stdout.includes(uri), 'the output holds the URI')
	assert.match(stdout, /^Dry run\. Nothing is written\.$/m)
	assert.match(stdout, /^Campsites with a numeric id: 2$/m)
	assert.match(stdout, /^ {2}233115: 2 campsites$/m)
	assert.match(stdout, new RegExp(`_id ${old._id}  comments: 1 `))
	assert.match(stdout, new RegExp(`_id ${copy._id}  comments: 0 `))
	assert.match(stdout, /^Run again with --yes/m)
	assert.deepStrictEqual(await allCampsites(), before)
})

test('with --yes the CLI converts the ids', async () => {
	await insertWindowDuplicates()

	const {code, stdout} = await run(['--yes'], inMemory())

	assert.strictEqual(code, 0)
	assert.match(stdout, /^Database: /m)
	assert.match(
		stdout,
		/^Campsites whose id changed from a number to a string: 2$/m,
	)
	assert.match(stdout, /^ {2}233115: 2 campsites$/m)
	assert.strictEqual(
		await Campsite.collection.countDocuments({id: {$type: 'number'}}),
		0,
	)
})

test('the CLI refuses to run without MONGO_URI', async () => {
	const {code, stderr} = await run(['--yes'], {PATH: process.env.PATH})

	assert.strictEqual(code, 1)
	assert.match(stderr, /Set MONGO_URI/)
})

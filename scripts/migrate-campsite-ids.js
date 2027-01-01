// One-off: converts Campsite ids stored as numbers to strings.
//
// Campsite.id became a String so Activity Pass ids (AP25987) can be stored.
// Documents saved before that hold a number, which a lookup by string no
// longer finds. Run this straight after the deploy that changes the schema.
//
// Between that deploy and this run, a visit to an old campsite finds nothing
// and creates a second document with a string id and no comments. The
// duplicate list shows whether that happened, with each copy's _id, comment
// count and creation time, so the owner can pick the one to keep. This script
// does not merge them.
//
// It connects to MONGO_URI from the environment, which may be a real database:
// the shell it runs in decides. It prints that database's host and name first.
//
//   MONGO_URI=... node scripts/migrate-campsite-ids.js        dry run, no writes
//   MONGO_URI=... node scripts/migrate-campsite-ids.js --yes  converts the ids
//
// A second run with --yes changes nothing.
const mongoose = require('mongoose')

const NUMERIC_ID = {id: {$type: 'number'}}

/**
 * Each id, as a string, that two or more campsites share once numeric ids are
 * converted. Gives the same answer before and after the conversion.
 *
 * @param {import('mongoose').mongo.Db} db
 * @returns {Promise<{id: string, documents: {_id: import('mongoose').Types.ObjectId, comments: number, createdAt: Date, createdFrom: 'createdAt' | '_id'}[]}[]>}
 */
const findDuplicateIds = async (db) => {
	const groups = await db
		.collection('campsites')
		.aggregate([
			{$match: {id: {$type: ['number', 'string']}}},
			{$sort: {_id: 1}},
			{
				$group: {
					_id: {$toString: '$id'},
					documents: {
						$push: {
							_id: '$_id',
							// Guarded: $size fails on anything but an array.
							comments: {
								$cond: [{$isArray: '$comments'}, {$size: '$comments'}, 0],
							},
							createdAt: '$createdAt',
						},
					},
				},
			},
			{$match: {$expr: {$gte: [{$size: '$documents'}, 2]}}},
			{$sort: {_id: 1}},
		])
		.toArray()
	// Campsites saved before createdAt existed lack it. Their ObjectId holds
	// the time they were made.
	return groups.map(({_id, documents}) => ({
		id: _id,
		documents: documents.map(({_id: documentId, comments, createdAt}) =>
			createdAt instanceof Date
				? {_id: documentId, comments, createdAt, createdFrom: 'createdAt'}
				: {
						_id: documentId,
						comments,
						createdAt: documentId.getTimestamp(),
						createdFrom: '_id',
					},
		),
	}))
}

/**
 * What a run with --yes would do, without writing anything.
 *
 * @param {import('mongoose').mongo.Db} db
 * @returns {Promise<{numeric: number, duplicates: Awaited<ReturnType<typeof findDuplicateIds>>}>}
 */
const planCampsiteIds = async (db) => {
	const [numeric, duplicates] = await Promise.all([
		db.collection('campsites').countDocuments(NUMERIC_ID),
		findDuplicateIds(db),
	])
	return {numeric, duplicates}
}

/**
 * Converts every numeric `id` in the campsites collection to a string, then
 * lists each id found on two or more documents.
 *
 * @param {import('mongoose').mongo.Db} db
 * @returns {Promise<{changed: number, duplicates: Awaited<ReturnType<typeof findDuplicateIds>>}>}
 */
const migrateCampsiteIds = async (db) => {
	const {modifiedCount} = await db
		.collection('campsites')
		.updateMany(NUMERIC_ID, [{$set: {id: {$toString: '$id'}}}])
	return {changed: modifiedCount, duplicates: await findDuplicateIds(db)}
}

const printDuplicates = (duplicates) => {
	if (!duplicates.length) {
		console.log('No id appears on two or more campsites.')
		return
	}
	console.log('These ids appear on two or more campsites:')
	for (const {id, documents} of duplicates) {
		console.log(`  ${id}: ${documents.length} campsites`)
		for (const {_id, comments, createdAt, createdFrom} of documents) {
			const from = createdFrom === '_id' ? ' (from its _id)' : ''
			console.log(
				`    _id ${_id}  comments: ${comments}  created: ${createdAt.toISOString()}${from}`,
			)
		}
	}
}

const main = async () => {
	const uri = process.env.MONGO_URI
	if (!uri) {
		console.error('Set MONGO_URI to the database to migrate.')
		process.exitCode = 1
		return
	}
	const write = process.argv.slice(2).includes('--yes')
	await mongoose.connect(uri)
	try {
		// The live connection's host and name, never the URI: it can hold a
		// password.
		const {host, port, name, db} = mongoose.connection
		console.log(`Database: ${name} on ${host}:${port}`)

		if (!write) {
			const {numeric, duplicates} = await planCampsiteIds(db)
			console.log('Dry run. Nothing is written.')
			console.log(`Campsites with a numeric id: ${numeric}`)
			printDuplicates(duplicates)
			console.log('Run again with --yes to convert them.')
			return
		}

		const {changed, duplicates} = await migrateCampsiteIds(db)
		console.log(
			`Campsites whose id changed from a number to a string: ${changed}`,
		)
		printDuplicates(duplicates)
	} finally {
		await mongoose.disconnect()
	}
}

if (require.main === module) {
	main().catch((error) => {
		// A driver error can quote the connection string, password included.
		const uri = process.env.MONGO_URI
		const text = String(error?.stack ?? error)
		console.error(uri ? text.replaceAll(uri, '<MONGO_URI>') : text)
		process.exitCode = 1
	})
}

module.exports = {findDuplicateIds, planCampsiteIds, migrateCampsiteIds}

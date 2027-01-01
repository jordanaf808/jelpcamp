// One-off: converts Campsite ids stored as numbers to strings.
//
// Campsite.id became a String so Activity Pass ids (AP25987) can be stored.
// Documents saved before that hold a number, which a lookup by string no
// longer finds. Run this straight after the deploy that changes the schema.
//
// Between that deploy and this run, a visit to an old campsite finds nothing
// and creates a second document with a string id and no comments. The
// duplicate list shows whether that happened. This script does not merge them.
//
// Run: MONGO_URI=<connection string> node scripts/migrate-campsite-ids.js
// It reads MONGO_URI from the environment only, never from .env, so the
// database it changes is always the one named on the command line.
// A second run changes nothing.
const mongoose = require('mongoose')

/**
 * Converts every numeric `id` in the campsites collection to a string, then
 * lists each id found on two or more documents.
 *
 * @param {import('mongoose').mongo.Db} db
 * @returns {Promise<{changed: number, duplicates: {id: string, count: number}[]}>}
 */
const migrateCampsiteIds = async (db) => {
	const campsites = db.collection('campsites')
	const {modifiedCount} = await campsites.updateMany({id: {$type: 'number'}}, [
		{$set: {id: {$toString: '$id'}}},
	])
	const duplicates = await campsites
		.aggregate([
			{$match: {id: {$type: 'string'}}},
			{$group: {_id: '$id', count: {$sum: 1}}},
			{$match: {count: {$gte: 2}}},
			{$sort: {_id: 1}},
		])
		.toArray()
	return {
		changed: modifiedCount,
		duplicates: duplicates.map(({_id, count}) => ({id: _id, count})),
	}
}

const main = async () => {
	const uri = process.env.MONGO_URI
	if (!uri) {
		console.error('Set MONGO_URI to the database to migrate.')
		process.exitCode = 1
		return
	}
	await mongoose.connect(uri)
	try {
		const {changed, duplicates} = await migrateCampsiteIds(
			mongoose.connection.db,
		)
		console.log(
			`Campsites whose id changed from a number to a string: ${changed}`,
		)
		if (duplicates.length) {
			console.log('These ids appear on two or more campsites:')
			for (const {id, count} of duplicates) console.log(`  ${id}: ${count}`)
		} else {
			console.log('No id appears on two or more campsites.')
		}
	} finally {
		await mongoose.disconnect()
	}
}

if (require.main === module) {
	main().catch((error) => {
		console.error(error)
		process.exitCode = 1
	})
}

module.exports = {migrateCampsiteIds}

// Fills a local database with demo data: the user elmer (password fudd),
// three real RIDB facilities from tests/fixtures/, a few comments and two
// favorites. No copy of live data, because that would bring real usernames
// and password hashes into the sandbox.
//
// Run: npm run seed
// It reads MONGO_URI (from .env if the environment has none), refuses any
// host but localhost or 127.0.0.1, and connects to that one host directly.
// A rerun changes nothing, as long as nothing else writes at the same time.
// After PR 1's `id: String` change, run scripts/migrate-campsite-ids.js on the
// sandbox before seeding again, or the rerun creates string-ID duplicates.

const mongoose = require('mongoose')
const User = require('../models/user')
const Campsite = require('../models/campsite')
const Comment = require('../models/comment')
const {placeOf} = require('../utils/mutateData')

const LOCAL_HOSTS = ['localhost', '127.0.0.1']
// Without directConnection the driver discovers replica-set members from the
// first host and writes to the primary, wherever that is. The options object
// overrides directConnection=false in the URI.
const CONNECT_OPTIONS = {directConnection: true}
const DEMO_USERNAME = 'elmer'
const DEMO_PASSWORD = 'fudd'
const FACILITIES = ['233115', '232447', '257040'].map((id) =>
	require(`../tests/fixtures/ridb-facility-${id}-full.json`),
)
const COMMENTS = [
	{facilityId: '233115', text: 'Quiet sites by the creek. Bring bug spray.'},
	{facilityId: '233115', text: 'The loop road is rough after rain.'},
	{facilityId: '232447', text: 'Book early. The valley fills by noon.'},
]
const FAVORITE_IDS = ['232447', '257040']

// Parsed by hand: a substring check passes localhost.evil.com. One host only,
// because a host list lets the driver reach the other members. Any proxy*
// option is refused, because the driver would connect through that proxy.
// mongodb+srv:// resolves its hosts through DNS, so it is refused too.
/**
 * @param {string | undefined} uri
 * @returns {boolean} whether the URI names one host, localhost or 127.0.0.1, and no proxy
 */
const isLocalMongoUri = (uri) => {
	const match = /^mongodb:\/\/([^/?]*)[^?]*(?:\?(.*))?$/.exec(uri ?? '')
	if (!match) return false
	const [, authority, query = ''] = match
	const hostEntry = authority.slice(authority.lastIndexOf('@') + 1)
	const [host, port, ...rest] = hostEntry.split(':')
	if (hostEntry.includes(',') || rest.length) return false
	if (port !== undefined && !/^\d+$/.test(port)) return false
	const optionNames = [...new URLSearchParams(query).keys()]
	if (optionNames.some((name) => name.toLowerCase().startsWith('proxy'))) {
		return false
	}
	return LOCAL_HOSTS.includes(host.toLowerCase())
}

const ensureUser = async () => {
	const existing = await User.findOne({username: DEMO_USERNAME})
	if (existing) return {user: existing, created: false}
	// The same call the register route makes, so the hash and salt match a
	// real sign-up.
	const user = await User.register(
		new User({username: DEMO_USERNAME}),
		DEMO_PASSWORD,
	)
	return {user, created: true}
}

// The ID goes in as the fixture's string. The current schema casts it to a
// Number and a String schema stores it as is, so this works on either.
const ensureCampsite = async (facility) => {
	const result = await Campsite.findOneAndUpdate(
		{id: facility.FacilityID},
		{
			$setOnInsert: {
				name: facility.FacilityName,
				geometry: facility.GEOJSON,
				...placeOf(facility),
			},
		},
		{upsert: true, returnDocument: 'after', includeResultMetadata: true},
	)
	return {
		campsite: result.value,
		created: !result.lastErrorObject.updatedExisting,
	}
}

const ensureComment = async (campsite, user, text) => {
	const existing = await Comment.exists({
		_id: {$in: campsite.comments},
		'author.id': user._id,
		text,
	})
	if (existing) return false
	const comment = await Comment.create({
		text,
		author: {id: user._id, username: user.username},
	})
	// No transaction, as in routes/comments.js: a failed link removes the
	// comment, so a rerun does not leave an orphan behind.
	try {
		await Campsite.updateOne(
			{_id: campsite._id},
			{$push: {comments: comment._id}},
		)
	} catch (err) {
		await Comment.deleteOne({_id: comment._id})
		throw err
	}
	campsite.comments.push(comment._id)
	return true
}

const tally = (createdFlags) => {
	const created = createdFlags.filter(Boolean).length
	return {created, existing: createdFlags.length - created}
}

/**
 * Seeds the database mongoose is connected to. A rerun changes nothing.
 * @returns {Promise<Record<'users' | 'campsites' | 'comments' | 'favorites', {created: number, existing: number}>>}
 */
const seed = async () => {
	// The live connection, not the URI: this is what the writes reach.
	const {host} = mongoose.connection
	if (!LOCAL_HOSTS.includes(host?.toLowerCase())) {
		throw new Error(`refusing to seed a database on host ${host}`)
	}

	const {user, created: userCreated} = await ensureUser()
	const campsites = new Map()
	const campsitesCreated = []
	for (const facility of FACILITIES) {
		const {campsite, created} = await ensureCampsite(facility)
		campsites.set(facility.FacilityID, campsite)
		campsitesCreated.push(created)
	}
	const commentsCreated = []
	for (const {facilityId, text} of COMMENTS) {
		commentsCreated.push(
			await ensureComment(campsites.get(facilityId), user, text),
		)
	}
	const favoriteIds = FAVORITE_IDS.map((id) => campsites.get(id)._id)
	const favoritesCreated = favoriteIds.map(
		(id) => !user.favorites.some((favorite) => favorite.equals(id)),
	)
	await User.updateOne(
		{_id: user._id},
		{$addToSet: {favorites: {$each: favoriteIds}}},
	)

	return {
		users: tally([userCreated]),
		campsites: tally(campsitesCreated),
		comments: tally(commentsCreated),
		favorites: tally(favoritesCreated),
	}
}

const summaryOf = (result) => {
	const line = (key) =>
		Object.entries(result).map(([kind, counts]) => `${counts[key]} ${kind}`)
	return (
		`seed: created ${line('created').join(', ')}; ` +
		`already there: ${line('existing').join(', ')}`
	)
}

const main = async () => {
	require('dotenv').config()
	const uri = process.env.MONGO_URI
	if (!isLocalMongoUri(uri)) {
		console.error(
			'seed: refusing to run: MONGO_URI must name one host, localhost or 127.0.0.1, and no proxy',
		)
		process.exitCode = 1
		return
	}
	await mongoose.connect(uri, CONNECT_OPTIONS)
	try {
		console.log(summaryOf(await seed()))
	} finally {
		await mongoose.disconnect()
	}
}

if (require.main === module) {
	main().catch((err) => {
		console.error(`seed: ${err.message}`)
		process.exitCode = 1
	})
}

module.exports = {
	seed,
	isLocalMongoUri,
	CONNECT_OPTIONS,
	DEMO_USERNAME,
	DEMO_PASSWORD,
}

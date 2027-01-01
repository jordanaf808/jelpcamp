// Fills a local database with demo data: the user elmer (password fudd), the
// fixture facilities that have coordinates, a few comments and two favorites.
// No copy of live data, because that would bring real usernames and password
// hashes into the sandbox.
//
// Run: npm run seed
// It reads MONGO_URI (from .env if the environment has none) and refuses any
// host but localhost or 127.0.0.1. A second run changes nothing.

const mongoose = require('mongoose')
const User = require('../models/user')
const Campsite = require('../models/campsite')
const Comment = require('../models/comment')
const {placeOf} = require('../utils/mutateData')
const {RECDATA} = require('../tests/fixtures/ridb-facilities-list-full.json')

const LOCAL_HOSTS = ['localhost', '127.0.0.1']
const DEMO_USERNAME = 'elmer'
const DEMO_PASSWORD = 'fudd'
const COMMENTS = [
	{facilityId: '233115', text: 'Quiet sites by the creek. Bring bug spray.'},
	{facilityId: '233115', text: 'The loop road is rough after rain.'},
	{facilityId: '900002', text: 'Good river access from the lower loop.'},
]
const FAVORITE_IDS = ['233115', '900001']

// Parses the host list by hand: WHATWG URL rejects a mongodb:// host list
// with ports, and a substring check passes localhost.evil.com. Every host in
// the list must be local, so a local replica set passes and a list with one
// remote member does not. mongodb+srv:// always resolves hosts through DNS,
// so it is refused.
/**
 * @param {string | undefined} uri
 * @returns {boolean} whether every host in the URI is localhost or 127.0.0.1
 */
const isLocalMongoUri = (uri) => {
	const match = /^mongodb:\/\/([^/?]*)/.exec(uri ?? '')
	if (!match) return false
	const authority = match[1]
	const hostList = authority.slice(authority.lastIndexOf('@') + 1)
	return hostList.split(',').every((entry) => {
		const [host, port, ...rest] = entry.split(':')
		if (rest.length || (port !== undefined && !/^\d+$/.test(port))) {
			return false
		}
		return LOCAL_HOSTS.includes(host.toLowerCase())
	})
}

const ensureUser = async () => {
	const existing = await User.findOne({username: DEMO_USERNAME})
	if (existing) return existing
	// The same call the register route makes, so the hash and salt match a
	// real sign-up.
	return User.register(new User({username: DEMO_USERNAME}), DEMO_PASSWORD)
}

// The ID goes in as the fixture's string. The current schema casts it to a
// Number and a String schema stores it as is, so this works on either.
const ensureCampsite = (facility) =>
	Campsite.findOneAndUpdate(
		{id: facility.FacilityID},
		{
			$setOnInsert: {
				name: facility.FacilityName,
				geometry: facility.GEOJSON,
				...placeOf(facility),
			},
		},
		{upsert: true, returnDocument: 'after'},
	)

const ensureComment = async (campsite, user, text) => {
	const existing = await Comment.exists({
		_id: {$in: campsite.comments},
		'author.id': user._id,
		text,
	})
	if (existing) return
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
}

/**
 * Seeds the database mongoose is connected to. Safe to run again.
 * @returns {Promise<{user: string, campsites: number, comments: number, favorites: number}>}
 */
const seed = async () => {
	// The live connection, not the URI: this is what the writes reach.
	const {host} = mongoose.connection
	if (!LOCAL_HOSTS.includes(host?.toLowerCase())) {
		throw new Error(`refusing to seed a database on host ${host}`)
	}

	const user = await ensureUser()
	const campsites = new Map()
	for (const facility of RECDATA.filter((f) => f.GEOJSON.COORDINATES)) {
		campsites.set(facility.FacilityID, await ensureCampsite(facility))
	}
	for (const {facilityId, text} of COMMENTS) {
		await ensureComment(campsites.get(facilityId), user, text)
	}
	const favoriteIds = FAVORITE_IDS.map((id) => campsites.get(id)._id)
	await User.updateOne(
		{_id: user._id},
		{$addToSet: {favorites: {$each: favoriteIds}}},
	)

	return {
		user: user.username,
		campsites: campsites.size,
		comments: COMMENTS.length,
		favorites: favoriteIds.length,
	}
}

const main = async () => {
	require('dotenv').config()
	const uri = process.env.MONGO_URI
	if (!isLocalMongoUri(uri)) {
		console.error(
			'seed: refusing to run: MONGO_URI must point at localhost or 127.0.0.1',
		)
		process.exitCode = 1
		return
	}
	await mongoose.connect(uri)
	try {
		const result = await seed()
		console.log(
			`seed: user ${result.user}, ${result.campsites} campsites, ` +
				`${result.comments} comments, ${result.favorites} favorites`,
		)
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

module.exports = {seed, isLocalMongoUri, DEMO_USERNAME, DEMO_PASSWORD}

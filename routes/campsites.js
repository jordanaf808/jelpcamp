require('dotenv').config()
const express = require('express')
const Axios = require('axios').default
const router = express.Router()

const Campsite = require('../models/campsite')
const User = require('../models/user')

const mapsKey = require('../utils/mapsKey')
const mutateData = require('../utils/mutateData')
const {placeOf} = mutateData
const sanitizeDescription = require('../utils/sanitizeDescription')

// import Axios Cache Interceptor
const {setupCache} = require('axios-cache-interceptor')
// same object, but with updated typings.
const axios = setupCache(Axios)
// for debugging cache
// const { setupCache } = require('axios-cache-interceptor/dev');
// const axios = setupCache(Axios, {
//   debug: console.log
// });

axios.defaults.baseURL = 'https://ridb.recreation.gov/api/v1/'
axios.defaults.headers = {
	'Content-Type': 'application/json',
	apikey: process.env.RIDB_API_KEY,
	'Access-Control-Allow-Origin': '*',
	'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
}

// ==========|  INDEX  |========== \\

// *** Try to save the response to Local Storage
// *** Try to use campsite data in mongoDB to populate the homepage map and maybe cards... maybe need description data not in mongoDB.

// The index lists this search, and its form starts with the same choices.
// The values are strings, as a form sends them, so the form can mark its
// options. activityLabel names activity 9 on the page and is not sent to RIDB.
const DEFAULT_SEARCH = {activity: '9', activityLabel: 'Camping', limit: '25'}
// The search form's Limit options. RIDB answers a missing or empty limit
// with up to 1000 full records, which can time out.
const LIMITS = ['10', '25', '50']

router.get('/', async (req, res) => {
	// full: true adds each facility's photos, address and parent rec area.
	const {activity, limit} = DEFAULT_SEARCH
	const params = {activity, limit, full: true, sort: 'Date'}
	const response = await axios.get('/facilities', {
		params,
		cache: {ttl: 1800000},
	})
	const data = response.data.RECDATA
	// filter out any data withOUT GEOJSON and separate data for map feature
	const {recData, mapData} = mutateData(data)
	res.render('campsites/index', {
		recData,
		mapData,
		searchParams: DEFAULT_SEARCH,
		mapBox: true,
	})
})

// ==========|   SEARCH  |========== \\

router.get('/search', async (req, res) => {
	const search = req.query.search
	const state = req.query.state
	const activity = req.query.activities
	const limit = LIMITS.includes(req.query.limit)
		? req.query.limit
		: DEFAULT_SEARCH.limit
	const searchParams = {
		query: search,
		activity,
		state,
		limit,
		sort: 'Date',
	}
	const response = await axios.get('/facilities', {
		params: {...searchParams, full: true},
	})
	console.log('search response status: ', response.status)
	const data = response.data.RECDATA
	const {recData, mapData} = mutateData(data)
	console.log('response METADATA: ', response.data.METADATA)
	res.render('campsites/results', {
		recData,
		mapData,
		searchParams,
		mapBox: true,
	})
})

// ==========|  SHOW  |========== \\

router.get('/show/:id', async (req, res) => {
	const {id} = req.params
	// full: true adds the facility's links and its parent rec area to the
	// record. The photos are in it either way. This is the only RIDB request
	// the page needs.
	const response = await axios.get(`/facilities/${id}`, {
		params: {full: true},
		cache: {ttl: 1800000},
	})
	// The show route fetches a single facility and never passes through
	// mutateData, so it sanitizes at its own fetch boundary. The page renders
	// all three as markup: RIDB sends HTML in directions too ("<p>From Baker
	// City…").
	const recData = {
		...response.data,
		FacilityDescription: sanitizeDescription(response.data.FacilityDescription),
		FacilityDirections: sanitizeDescription(response.data.FacilityDirections),
		FacilityUseFeeDescription: sanitizeDescription(
			response.data.FacilityUseFeeDescription,
		),
	}
	const data = {
		recData,
		mediaData: recData.MEDIA,
		linksData: recData.LINK,
		// RECAREA holds a short summary of the parent rec area: its id, name
		// and link. A facility can also stand alone, with no parent.
		parentRecArea: recData.RECAREA[0] ?? {},
	}
	const place = placeOf(recData)
	const newCampsite = {
		name: recData.FacilityName,
		id: id,
		geometry: recData.GEOJSON,
		...place,
	}
	// Campground.findbyid if no create, if yes populate
	const foundCampsite = await Campsite.findOne({id: id})
		.populate('comments')
		.exec()
	if (!foundCampsite) {
		const madeCampsite = await Campsite.create(newCampsite)
		if (!madeCampsite) {
			console.log('err: ', madeCampsite)
		} else {
			console.log(madeCampsite)
			res.render('campsites/show', {
				data,
				foundCampsite: madeCampsite,
				favorite: false,
				mapsKey: mapsKey(),
				mapsMapId: process.env.MAPS_MAP_ID,
			})
		}
	} else {
		// Campsites saved before state and recAreaName existed lack them. An
		// update of just those fields, not save(): save() validates the whole
		// document, so an old campsite that fails today's schema would turn a
		// page that renders into a 500.
		const missing = Object.fromEntries(
			Object.entries(place).filter(
				([field, value]) => value && !foundCampsite[field],
			),
		)
		if (Object.keys(missing).length) {
			await Campsite.updateOne({_id: foundCampsite._id}, {$set: missing})
			// So this render sees them too.
			foundCampsite.set(missing)
		}
		if (req.isAuthenticated()) {
			const user = req.user
			const foundUser = await User.findById(user._id)
				.populate('favorites')
				.exec()
			let favorites = false
			for (const fav of foundUser.favorites) {
				if (fav._id.toString() === foundCampsite._id.toString()) {
					favorites = true
				}
			}
			if (favorites) {
				return res.render('campsites/show', {
					data,
					foundCampsite,
					favorite: true,
					mapsKey: mapsKey(),
					mapsMapId: process.env.MAPS_MAP_ID,
				})
			}
		}
		res.render('campsites/show', {
			data,
			foundCampsite,
			favorite: false,
			mapsKey: mapsKey(),
			mapsMapId: process.env.MAPS_MAP_ID,
		})
	}
})

// ==========|  404  |========== \\

router.use((req, res) => {
	// place after routes. if user doesn't select
	// above routes this 404 route will run.
	// console.log("request 404!!!")
	res.send('Go Back Home Lassie!')
})

module.exports = router

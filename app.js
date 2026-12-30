// This module BUILDS and EXPORTS the Express app. It deliberately does not
// listen, and does not connect to the database — server.js does both. Keeping
// those side effects out means a test can `require('./app')` without starting a
// server or binding a port, which was impossible before 2026-09-08.
//
// Note that `sessionStore` below is constructed at module load on mongoose's
// MongoClient, so mongoose must already be connected when this file is
// required: server.js connects first, and a test does the same in
// tests/setup.js. The URI is chosen in utils/connectDB.js (MONGO_URI, or
// PREVIEW_MONGO_URI on a Render preview), so any caller (a test, in particular)
// must set its environment BEFORE connecting. dotenv does not overwrite
// variables that are already set, so an explicit value always wins.
//
// Also note dotenv resolves `.env` relative to the CURRENT WORKING DIRECTORY,
// not to this file.
require('dotenv').config()
const express = require('express')
const app = express()
const passport = require('passport')
const LocalStrategy = require('passport-local')
const methodOverride = require('method-override')
const session = require('express-session')
// connect-mongo 6 ships dual ESM/CJS and no longer default-exports the class to
// CJS callers: require() returns a namespace object, so this must be destructured.
const {MongoStore} = require('connect-mongo')
const mongoose = require('mongoose')
const sanitizeRequest = require('./middleware/sanitize')
const flash = require('./middleware/flash')
const helmet = require('helmet')

// Models
const User = require('./models/user')
// const seedDB	 	 			= require("./seeds");

// Routes.
const indexRoutes = require('./routes/index')
const userRoutes = require('./routes/users')
const campsitesRoutes = require('./routes/campsites')
const commentsRoutes = require('./routes/comments')

// Utils
const ExpressError = require('./utils/ExpressError')

app.use(express.urlencoded({extended: true}))
app.use(express.static(__dirname + '/public'))
app.set('view engine', 'ejs')
app.use(methodOverride('_method'))
app.use(sanitizeRequest)

// Content Security Policy. Origins below were derived by scanning views/ and
// public/ for every externally-loaded resource — see docs/security-audit/security-audit.md.
// script-src has no 'unsafe-inline', so injected inline script cannot execute —
// and neither can any inline script the views themselves ship. Page scripts
// belong in public/js/, loaded with a src; tests/inlineScripts.test.js enforces
// that for the pages with forms.
const scriptSrcUrls = [
	// Never list jsDelivr or cdnjs as a whole host: they serve any npm package
	// and a large library set, so that would allow every script on them. Name
	// the file's full URL instead. tests/csp.test.js fails if a page loads a
	// script that is not listed here.
	'https://api.mapbox.com',
	'https://maps.googleapis.com',
	'https://embedr.flickr.com',
	'https://widgets.flickr.com', // embedr chain-loads its client code from here
]
const styleSrcUrls = ['https://fonts.googleapis.com', 'https://api.mapbox.com']
const connectSrcUrls = [
	'https://api.mapbox.com',
	'https://events.mapbox.com',
	'https://a.tiles.mapbox.com',
	'https://b.tiles.mapbox.com',
	// Google Maps runtime fetches. Per Google's CSP guidance, googleapis.com
	// MUST be present or the Maps JS API rejects requests outright.
	// https://developers.google.com/maps/documentation/javascript/content-security-policy
	'https://*.googleapis.com',
	'https://*.gstatic.com',
	'https://*.google.com',
]
const fontSrcUrls = ['https://fonts.gstatic.com']

app.use(
	helmet({
		contentSecurityPolicy: {
			directives: {
				defaultSrc: ["'self'"],
				// 'wasm-unsafe-eval' lets the Maps vector renderer (webgl.js,
				// shared-label-worker.js) compile its WebAssembly module. It only
				// covers WebAssembly.instantiate(); unlike 'unsafe-eval' it does not
				// enable JS eval()/Function()/string setTimeout.
				scriptSrc: ["'self'", "'wasm-unsafe-eval'", ...scriptSrcUrls],
				// 'unsafe-inline' stays for the map libraries, which add inline
				// styles at runtime. No view has a style="..." attribute any more.
				// Dropping it is a separate change, checked on both maps.
				styleSrc: ["'self'", "'unsafe-inline'", ...styleSrcUrls],
				// data: is needed because the Google Maps label worker fetch()es
				// base64 marker images. It reads bytes already in the page and
				// never touches the network. Google's CSP guide lists it too.
				connectSrc: ["'self'", 'data:', ...connectSrcUrls],
				fontSrc: ["'self'", ...fontSrcUrls],
				// Campsite photos come from the RIDB API, whose hosts are not known
				// until runtime, so any https image is allowed. Images cannot execute.
				imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
				workerSrc: ["'self'", 'blob:'], // mapbox-gl uses blob workers
				objectSrc: ["'none'"],
			},
		},
		// helmet's default is no-referrer, which stops browsers sending a Referer
		// even to this site, so utils/safeBack.js could never see the page a user
		// came from and every "back" redirect landed on /. same-origin sends the
		// referrer to this site only; other sites still receive nothing.
		referrerPolicy: {policy: 'same-origin'},
	}),
)

// seed the DB
// seedDB();

// Store the session data on MongoDB instead of in Local Memory.
// SESSION_STORE_SECRET encrypts the session payload at rest — a different job
// from signing the cookie, so a different key.
//
// History worth keeping: connect-mongo 5.1.0 declared `kruptein: ^3.0.0`, which
// floated to 3.4.0 and broke sessions twice over — a character-class gate that
// rejected a 128-hex-char secret, and a double JSON.parse that made every read
// throw. connect-mongo 6 pins kruptein 3.0.8, which has neither. Keep this
// secret mixed-case with digits and symbols anyway: it costs nothing and
// survives the pin being loosened again.
// Running this file directly does nothing useful. Say so, rather than let the
// next check blame mongoose, which nobody connected because nobody ran server.js.
if (require.main === module) {
	console.error(
		'app.js builds the app but does not start a server.\n' +
			'Run `npm start` (which runs server.js) instead.',
	)
	process.exit(1)
}

// The store shares mongoose's MongoClient, so the app holds one connection pool
// and the URI is chosen in one place. getClient() is undefined until
// mongoose.connect() has been called.
const client = mongoose.connection.getClient()
if (!client) {
	throw new Error(
		'mongoose must connect before app.js is loaded: the session store uses its connection.',
	)
}
const sessionStore = new MongoStore({
	client,
	touchAfter: 24 * 60 * 60,
	crypto: {
		secret: process.env.SESSION_STORE_SECRET,
	},
})

// Session Config
// currently using default memory store, also templates for Redis, Mongo, etc...
const sessionConfig = {
	store: sessionStore,
	// SESSION_SECRET HMAC-signs the session cookie. No complexity rules apply.
	secret: process.env.SESSION_SECRET,
	resave: false,
	saveUninitialized: false,
	cookie: {
		httpOnly: true,
		// There is deliberately no `expires`. It used to be
		// `Date.now() + <7 days>`, which JavaScript evaluates ONCE when this module
		// is loaded — so every session ever issued by a given process shared one
		// absolute expiry, and a session handed out eight days into an uptime
		// period was born already expired. `maxAge` is relative and is applied per
		// session, which is the behaviour that was intended all along.
		maxAge: 1000 * 60 * 60 * 24 * 7,
		// Never transmit the session cookie over plain HTTP in production.
		// Off in development so localhost, which has no TLS, still works.
		secure: process.env.NODE_ENV === 'production',
		// CSRF defence-in-depth: withheld from cross-site form posts, still sent on
		// ordinary top-level navigations back into the site.
		sameSite: 'lax',
	},
}

// Required by `secure` above. Render terminates TLS at its proxy and forwards
// plain HTTP internally, so Express sees an insecure connection and would refuse
// to set a secure cookie — silently breaking login in production while working
// perfectly on localhost. Trusting proxy hops makes req.secure read
// X-Forwarded-Proto instead.
//
// The value is 3, and it must match the REAL hop count. `trust proxy: n` does
// not mean "trust n proxies and find the client" — it means "walk n entries back
// from the right of X-Forwarded-For". Those coincide only when n equals the
// actual chain length. Measured in production 2026-09-08:
//
//   X-Forwarded-For: 216.163.65.232, 104.23.251.43, 10.194.193.7
//                    └─ the client   └─ Cloudflare   └─ Render's internal router
//                    ^^^^^^^^^^^^^^ 3rd from the right
//
// This was `1` until 2026-09-08, which resolved req.ip to the Render-internal
// 10.x address. Those rotate across a small pool — three were observed
// (10.194.193.7, 10.197.58.164, 10.199.46.133) — so express-rate-limit keyed
// every visitor by which routing pod served them. The whole site shared roughly
// three buckets, and one person's failed logins could lock out strangers.
// See docs/security-audit/security-audit.md for the full write-up.
//
// Why not `true`: it takes the LEFTMOST entry, which is client-supplied, so
// anyone can spoof it. Verified against the real chain — `true` returns an
// attacker's injected value, `3` returns the client. Counting from the right
// works because Cloudflare inserts the true client address at a fixed position;
// entries an attacker prepends shift left and are ignored.
//
// ⚠️ This number is tied to the deployment topology. If Render or Cloudflare
// change the hop count it breaks silently — neither express-rate-limit
// validation catches a value that is merely too low. Re-measure after any
// platform change.
app.set('trust proxy', 3)

//PASSPORT configuration
app.use(session(sessionConfig))
app.use(flash)
app.use(passport.initialize())
app.use(passport.session())
passport.use(new LocalStrategy(User.authenticate()))
passport.serializeUser(User.serializeUser())
passport.deserializeUser(User.deserializeUser())

// Middleware to pass user and flash info in any response from our server.
app.use((req, res, next) => {
	// console.log(req);
	res.locals.currentUser = req.user
	res.locals.error = req.flash('error')
	res.locals.success = req.flash('success')
	next()
})

app.use(indexRoutes)
app.use('/user', userRoutes)
app.use('/campsites/:id/comments', commentsRoutes)
app.use('/campsites', campsitesRoutes)

// Adds the 'currentUser' info to the 'req'uest in the '.user' object.
// every 'app.'... request will append this, like a middleware.
// 6/23/23 added 'err'

// A path-less app.use() after every route is the catch-all. Express 5 rejects
// the bare '*' path that app.all('*') used; this form works on 4 and 5.
app.use((req, res, next) => {
	next(new ExpressError('Page Not Found', 404))
})

app.use((err, req, res, next) => {
	const {statusCode = 500} = err
	if (!err.message) err.message = 'Error.'
	// Some errors arrive after the response has already gone out. express-session
	// saves the session inside its res.end patch, so a session-store failure
	// reaches here via next(err) once the body is flushed. Writing again throws
	// ERR_HTTP_HEADERS_SENT, which buries the error that actually mattered.
	// Delegating to Express's default handler closes the connection instead.
	if (res.headersSent) return next(err)
	// err.stack, not err: an Axios error carries the request it made, and
	// printing the object would put the RIDB key in the log.
	if (statusCode >= 500) console.error(err.stack)
	// An error's message is not always ours: Mongoose quotes the value it could
	// not cast, and that value can come straight from the URL. So no error is
	// sent as HTML, and a server error's own message goes to the log only.
	res
		.status(statusCode)
		.type('text')
		.send(statusCode >= 500 ? 'Something went wrong.' : err.message)
})

// Expose the store so a test teardown can wait on it; nothing in the request
// path uses this.
//
// Teardown ordering matters: connect-mongo starts building its TTL index as soon
// as its client connects, with no request needed, and closing the client does
// not wait for it. Closing mid-build makes the in-flight createIndex reject with
// MongoClientClosedError. Await `sessionStore.collectionP` before closing
// mongoose's connection — tests/setup.js stop() does. Production never hits
// this because production never closes the connection.
app.set('sessionStore', sessionStore)

module.exports = app

// The live scene inside <wandur-campsite> (wandurCampsite.js): WebGL, the
// camera and the render loop. The element imports this module, with
// three.js, only for visitors at 900px and up with motion allowed.
import {buildScene} from './campsiteScene.mjs'

/**
 * Builds the scene and compiles its shaders, ready to run.
 * @param {object} T the three.js module
 * @param {object} el what the element lends the scene:
 *   host, the element (its size, the pointer); mount(canvas), which puts the
 *   canvas in its shadow root; place(points, choose), which moves the pins,
 *   and with choose also decides which show; values, the pins' Activity
 *   values in order; lost(), called if the GPU drops the WebGL context.
 * @returns {Promise<{run: function(): void, resize: function(): void,
 *   stop: function(): void}>}
 *   Throws, after cleaning up, if there is no WebGL 2 or the build fails.
 */
export const start = async (T, {host, mount, place, values, lost}) => {
	const canvas = document.createElement('canvas')
	canvas.setAttribute('aria-hidden', 'true')
	mount(canvas)
	const mouse = {x: 0, y: 0, easedX: 0, easedY: 0}
	let renderer = null
	let world = null
	let onScreen = null
	let running = false
	let frameId = 0

	const onPointerMove = (e) => {
		if (e.pointerType === 'touch') return
		const r = host.getBoundingClientRect()
		mouse.x = (e.clientX - r.left) / r.width - 0.5
		mouse.y = (e.clientY - r.top) / r.height - 0.5
	}
	const onPointerLeave = () => {
		mouse.x = mouse.y = 0
	}

	// Undoes everything, from any point after the canvas was mounted.
	const stop = () => {
		running = false
		cancelAnimationFrame(frameId)
		onScreen?.disconnect()
		host.removeEventListener('pointermove', onPointerMove)
		host.removeEventListener('pointerleave', onPointerLeave)
		canvas.removeEventListener('webglcontextlost', lost)
		world?.scene.traverse((obj) => {
			obj.geometry?.dispose()
			for (const mat of [].concat(obj.material || [])) mat.dispose()
		})
		// dispose() keeps the WebGL context. Losing it, and dropping the
		// canvas, frees it: a browser holds only a few at a time.
		renderer?.dispose()
		renderer?.forceContextLoss()
		canvas.remove()
	}

	try {
		// Asked for here, so a missing WebGL 2 (three.js needs it) throws
		// before the scene is built, and before three.js logs a console.error.
		const options = {antialias: true, alpha: true}
		const gl = canvas.getContext('webgl2', options)
		if (!gl) throw new Error('WebGL 2 is unavailable.')
		// A GPU reset or a switch between GPUs drops the context. The element
		// then goes back to its still.
		canvas.addEventListener('webglcontextlost', lost)
		renderer = new T.WebGLRenderer({canvas, context: gl, ...options})
		renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
		renderer.setClearColor(0x000000, 0)
		renderer.shadowMap.enabled = true
		renderer.shadowMap.type = T.PCFShadowMap
		// Nothing that casts a shadow moves, so the shadow map is drawn once.
		renderer.shadowMap.autoUpdate = false
		renderer.shadowMap.needsUpdate = true
		world = buildScene(T)
	} catch (err) {
		stop()
		throw err
	}

	const anchors = values.map((value) => world.anchors[value])
	const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 160)
	const v = new T.Vector3()
	let w = 1
	let h = 1
	let t = 0
	let visible = true

	const project = (point) => {
		v.copy(point).project(cam)
		return {x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h}
	}

	// One frame: drift and mouse tilt, the fire, then the pins over it.
	const frame = (dt) => {
		t += dt
		mouse.easedX += (mouse.x - mouse.easedX) * 0.06
		mouse.easedY += (mouse.y - mouse.easedY) * 0.06
		const drift = Math.sin(t * 0.18) * 0.03
		world.aim(cam, mouse.easedX * 0.07 + drift, -mouse.easedY * 0.05)
		world.tick(t)
		renderer.render(world.scene, cam)
		place(anchors.map(project), false)
	}

	// Which pins show is decided at rest, once per size, so drift can't
	// make a pin blink. setSize clears the canvas, so a frame follows.
	const resize = () => {
		w = Math.max(1, host.clientWidth)
		h = Math.max(1, host.clientHeight)
		renderer.setSize(w, h, false)
		world.frame(cam, w, h)
		if (!running) return
		world.aim(cam)
		place(anchors.map(project), true)
		frame(0)
	}

	// The first frame is drawn at once, so the pins never show unplaced.
	const run = () => {
		running = true
		host.addEventListener('pointermove', onPointerMove)
		host.addEventListener('pointerleave', onPointerLeave)
		onScreen = new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting
		})
		onScreen.observe(host)
		resize()
		let last = performance.now()
		const step = (now) => {
			frameId = requestAnimationFrame(step)
			const dt = Math.min(0.05, (now - last) / 1000)
			last = now
			if (visible) frame(dt)
		}
		frameId = requestAnimationFrame(step)
	}

	try {
		resize()
		// Compiles the shaders off the main thread where the GPU driver allows
		// it, instead of in the first frame.
		await renderer.compileAsync(world.scene, cam)
	} catch (err) {
		stop()
		throw err
	}
	return {run, resize, stop}
}

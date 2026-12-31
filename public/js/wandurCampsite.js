// <wandur-campsite>: the campsite scene in the homepage hero
// (views/campsites/index.ejs), from design mockup 1c.
//
// Five pins set the search form's Activity. A click toggles `active` and fires
// a bubbling, composed `wandur-activity` event with {value, label}.
// heroSearch.js keeps the dropdown and `active` in step.
//
// From 900px the element shows a still of the scene (the <picture> the view
// puts inside it) with the pins over it. With motion allowed, after page
// load, it imports three.js and the live scene (data-three-src,
// data-scene-src) and fades the live scene in over the still. Without WebGL
// or if an import fails, the still stays. The pins are one set of buttons
// throughout, so focus, pressed state and tab order survive a start or stop.
;(() => {
	if (customElements.get('wandur-campsite')) return

	const LIVE = '(min-width: 900px) and (prefers-reduced-motion: no-preference)'
	// u and v place each pin on the still, in frame widths, from the point the
	// framing keeps 70% across and 60% down. They come from the live camera
	// (campsiteScene.mjs), as do 0.7, 0.6 and the aspect cap of 2.4; the still's
	// CSS in campsites.css uses the same numbers. See the plan's step 5.
	const STILL = {x: 0.7, y: 0.6, maxAspect: 2.4}
	// Left to right, so the tab order follows the screen.
	const PINS = [
		{value: '4', label: 'Auto touring', u: -0.0842, v: 0.0202},
		{value: '9', label: 'Camping', u: 0.0132, v: -0.0068},
		{value: '11', label: 'Fishing', u: 0.0211, v: -0.0784},
		{value: '14', label: 'Hiking', u: 0.0447, v: 0.0646},
		{value: '7', label: 'Climbing', u: 0.0887, v: 0.1935},
	]
	// The focus ring's 2px outline, 2px offset, and 2px to spare.
	const RING = 6
	const PIN_PARTS =
		'<span class="label"></span><span class="stem"></span><span class="dot"></span>'
	// Shadow DOM sees the page's custom properties but not its focus ring, so
	// .pin restates the ring. The host makes no stacking context (keep it
	// free of containment), so .pins' z-index lifts the pins over the hero's
	// shade and text; the canvas stays. The still hides once the live canvas
	// has faded in over it. Page CSS can't reach in, so reduced motion is
	// restated here too.
	const CSS = `
:host{display:block;position:relative;overflow:hidden}
canvas{position:absolute;inset:0;display:block;width:100%;height:100%;opacity:0;transition:opacity .6s}
:host([data-live]) canvas{opacity:1}
:host([data-live]) ::slotted(*){visibility:hidden;transition:visibility 0s .6s}
.pins{position:absolute;inset:0;z-index:3;pointer-events:none}
.pin{position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;padding:0;border:0;background:none;cursor:pointer;pointer-events:auto;will-change:transform}
.pin[hidden]{display:none}
.label{padding:6px 9px;border:1px solid var(--line-3);background:var(--surface-2);color:var(--text);font:500 var(--fs-mono-xs)/1.2 var(--font-mono);letter-spacing:.12em;text-transform:uppercase;white-space:nowrap;transition:background-color .2s,border-color .2s,color .2s}
.stem{width:1px;height:16px;background:rgba(201,212,160,.55)}
.dot{width:9px;height:9px;border-radius:50%;background:var(--sage);box-shadow:0 0 0 3px rgba(201,212,160,.22)}
.pin:hover .label{border-color:var(--sage)}
.pin:focus-visible{outline:none}
.pin:focus-visible .label{outline:2px solid var(--accent);outline-offset:2px}
.pin[aria-pressed="true"]:focus-visible .label{outline-color:var(--text)}
.pin[aria-pressed="true"] .label{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
.pin[aria-pressed="true"] .dot{background:var(--accent);box-shadow:0 0 0 4px rgba(232,121,43,.3)}
.pin[aria-pressed="true"] .stem{background:var(--accent)}
@media (prefers-reduced-motion:reduce){.label{transition:none}}
@media (forced-colors:active){.pin[aria-pressed="true"] .label{forced-color-adjust:none;background:Highlight;border-color:Highlight;color:HighlightText}}`

	const pageLoaded = new Promise((resolve) => {
		if (document.readyState === 'complete') resolve()
		else addEventListener('load', resolve, {once: true})
	})

	class WandurCampsite extends HTMLElement {
		static observedAttributes = ['active']

		constructor() {
			super()
			this._root = this.attachShadow({mode: 'open'})
			this._root.innerHTML = `<style>${CSS}</style><slot></slot><div class="pins"></div>`
			this._pinLayer = this._root.querySelector('.pins')
			this._pins = PINS.map((pin) => this._makePin(pin))
			this._pinLayer.append(...this._pins)
			// Bumped on every start and stop, so a start still loading when the
			// element stops (or restarts) knows to give up.
			this._run = 0
		}

		connectedCallback() {
			this.setAttribute('role', 'group')
			this.setAttribute('aria-label', 'Pick an activity')
			this._syncPins()
			this._resize = new ResizeObserver(() => this._layout())
			this._resize.observe(this)
			this._layout()
			this._query = matchMedia(LIVE)
			this._onQuery = () =>
				this._query.matches ? this._startLive() : this._stopLive()
			this._query.addEventListener('change', this._onQuery)
			this._onQuery()
		}

		disconnectedCallback() {
			this._query.removeEventListener('change', this._onQuery)
			this._resize.disconnect()
			this._stopLive()
		}

		attributeChangedCallback() {
			this._syncPins()
		}

		_makePin({value, label}) {
			const button = document.createElement('button')
			button.type = 'button'
			button.className = 'pin'
			button.dataset.value = value
			button.hidden = true
			button.innerHTML = PIN_PARTS
			button.firstChild.textContent = label
			button.addEventListener('click', () => {
				const next = this.getAttribute('active') === value ? '' : value
				this.setAttribute('active', next)
				this.dispatchEvent(
					new CustomEvent('wandur-activity', {
						detail: {value: next, label},
						bubbles: true,
						composed: true,
					}),
				)
			})
			return button
		}

		_syncPins() {
			const active = this.getAttribute('active') || ''
			for (const pin of this._pins) {
				pin.setAttribute('aria-pressed', String(pin.dataset.value === active))
			}
		}

		_layout() {
			if (this._live) this._live.resize()
			else this._layoutStill()
		}

		// The pins over the still: the live camera's framing, worked out ahead.
		_layoutStill() {
			const w = this.clientWidth
			const h = this.clientHeight
			if (!w || !h) return // hidden, below 900px
			const s = Math.min(w, STILL.maxAspect * h)
			const points = PINS.map(({u, v}) => ({
				x: STILL.x * w + u * s,
				y: STILL.y * h - v * s,
			}))
			this._place(points, true)
		}

		// Moves each pin's dot to its point. With choose, it first shows each
		// pin whose whole box, plus room for its focus ring, fits in the
		// element; a focused pin stays.
		_place(points, choose) {
			if (choose) {
				const w = this.clientWidth
				const h = this.clientHeight
				for (const pin of this._pins) pin.hidden = false
				// Every size is read before any pin hides: one layout, not five.
				const sizes = this._pins.map((p) => [p.offsetWidth, p.offsetHeight])
				this._pins.forEach((pin, i) => {
					const {x, y} = points[i]
					const [width, height] = sizes[i]
					const fits =
						x - width / 2 >= RING &&
						x + width / 2 <= w - RING &&
						y - height >= RING &&
						y <= h - RING
					pin.hidden = !fits && this._root.activeElement !== pin
				})
			}
			this._pins.forEach((pin, i) => {
				if (pin.hidden) return
				const {x, y} = points[i]
				pin.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`
			})
		}

		async _startLive() {
			if (this._wanted) return
			this._wanted = true
			const run = ++this._run
			try {
				// After load, so three.js doesn't compete with what the page
				// needs first: fonts, styles, the still, the map.
				await pageLoaded
				if (run !== this._run) return
				const [T, scene] = await Promise.all([
					import(this.dataset.threeSrc),
					import(this.dataset.sceneSrc),
				])
				if (run !== this._run) return
				const live = await scene.start(T, {
					host: this,
					mount: (canvas) => this._pinLayer.before(canvas),
					place: (points, choose) => this._place(points, choose),
					values: PINS.map((pin) => pin.value),
					lost: () => this._stopLive(),
				})
				if (run !== this._run) return live.stop()
				this._live = live
				live.run()
				this.setAttribute('data-live', '')
			} catch (err) {
				if (run !== this._run) return
				console.warn('<wandur-campsite>: no live scene.', err)
				this._stopLive()
			}
		}

		// Back to the still: below 900px, with motion turned off, or on error.
		_stopLive() {
			this._run++
			this._wanted = false
			this._live?.stop()
			this._live = null
			this.removeAttribute('data-live')
			this._layoutStill()
		}
	}

	customElements.define('wandur-campsite', WandurCampsite)
})()

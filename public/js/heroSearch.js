// Turns a pin in the list pages' hero scene (<wandur-campsite>,
// wandurCampsite.js) into a search: it sets the search form's Activity to the
// pin's value and submits the form, as the Search button does. Enter and
// Space on a focused pin fire the same click.
;(() => {
	const scene = document.querySelector('wandur-campsite')
	const activity = document.getElementById('search-activities')
	const form = activity?.form
	if (!scene || !form) return

	document.addEventListener('wandur-activity', (e) => {
		activity.value = e.detail.value
		// A value with no <option> leaves the select empty, and the search
		// would run with no activity.
		if (activity.value !== e.detail.value) return
		form.requestSubmit()
	})
})()

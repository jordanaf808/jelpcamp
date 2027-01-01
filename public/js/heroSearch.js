// Turns a pin in the homepage hero's scene (<wandur-campsite>,
// wandurCampsite.js) into a search: it sets the search form's Activity to the
// pin's value and submits the form, as the Search button does. Enter and
// Space on a focused pin fire the same click.
;(() => {
	const activity = document.getElementById('search-activities')
	if (!document.querySelector('wandur-campsite') || !activity) return

	document.addEventListener('wandur-activity', (e) => {
		activity.value = e.detail.value
		activity.form.requestSubmit()
	})
})()

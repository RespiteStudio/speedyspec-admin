/**
 * Contract of a site admin's Delete Site on a network (`ms-delete-site.php`, Tools > Delete
 * Site), with its email's link (`ms-delete-site.php?h=<hash>`).
 *
 * `data` is the page's router data (wp_admin_get_site_delete()): the document `title` ("Delete
 * Site", which the page host shows as the top-level heading) and the `bodyClasses`; then either
 * the form, `intro` (inline markup: the network's name, the button's name in `strong`),
 * `remember` (text), `confirmLabel` (text, with the site's address), `button` (the label) and the
 * write (`request`: `{ method: 'POST', route }`), with `sent` false; or, for the email's link,
 * `outcome` (`{ deleted, markup }`, inline markup: the goodbye or the stale link's text); or
 * `{ refusal, title }` when the classic screen dies (`refusal`: `{ status, heading, message }`,
 * text).
 *
 * WordPress decides the texts, whether the link deletes the site, and the email; the
 * implementation shows them. It sends `{ confirm: true }` to the request's route only when the
 * "I'm sure" box is checked (an unchecked form sends nothing, as classic shows the form again),
 * then shows the answer's text (`{ sent, markup }`, inline markup) in place of the form. A refused
 * write answers the classic text.
 *
 * `saved` carries the answer of the write.
 */
export default {
	id: 'core/site-delete',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	emits: [ 'saved' ],
};

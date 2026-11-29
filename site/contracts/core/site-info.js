/**
 * Contract of Edit Site's Info tab of the network admin (`network/site-info.php`).
 *
 * `data` is the page's router data (wp_admin_get_site_info()): the document `title` and the
 * `heading` ("Edit Site: <name>", text, which the page host shows as the top-level heading), the
 * `bodyClasses`, the tab strip (`nav`, see core/site-edit-nav), the `message` of the classic
 * `update=updated` argument (`{ type, text }`, or null), the Site Address (`url`: `{ editable,
 * value }`, text; the network's main site's is shown, not edited), the `registered` and
 * `lastUpdated` fields (text), the Attributes checkboxes (`attributes`: `[ { name, label,
 * checked, disabled } ]`, in classic's order, only those the site has), what plugins print on
 * {@see 'network_site_info_form'} (`formHtml`, HTML for LegacyHtml, or null) with its note
 * (`formNote`, text, or null), and the write (`request`: `{ method: 'POST', route }`, the route
 * with `context=network`); or `{ refusal, title }` when the classic screen dies (`refusal`:
 * `{ status, heading, message }`, text).
 *
 * WordPress decides which fields show, which checkboxes are disabled, the message and where the
 * write leads; the implementation shows them, sends `{ blog }` as the classic form posts it (the
 * address when editable, the dates, each checked checkbox that is not disabled as `'1'`) to the
 * request's route and follows the answer. A refused write answers the classic text.
 *
 * `saved` carries the answer of the write.
 */
export default {
	id: 'core/site-info',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	emits: [ 'saved' ],
};

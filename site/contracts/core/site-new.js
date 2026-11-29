/**
 * Contract of Add Site of the network admin (`network/site-new.php`).
 *
 * `data` is the page's router data (wp_admin_get_site_new()): the document `title` ("Add Site"),
 * the `bodyClasses`, the `message` of the classic `update=added` argument (`{ type, markup }`, inline
 * markup whose Edit Site link is a path relative to the admin, or null), the `required` texts
 * (`{ message, indicator }`, markup with spans), the Site Address field (`address`: `{ prefix,
 * suffix, description }`, the network's domain and path before the field or its domain after it,
 * text), the Site Language select (`language`: `{ options: [ { value, label, installed } ],
 * selected, groups }`, or null when the classic screen shows none), the Admin Email notes
 * (`emailNotes`, text) and suggestions (`suggest`: `{ enabled, type, field }`, user-suggest.js over
 * `GET users/suggest`), what plugins print on {@see 'network_site_new_form'} (`formHtml`, HTML for
 * LegacyHtml, or null) with its note (`formNote`, text, or null), and the write (`request`:
 * `{ method: 'POST', route }`, the route with `context=network`); or `{ refusal, title }` when the
 * classic screen dies (`refusal`: `{ status, heading, message }`, text).
 *
 * WordPress decides which fields show, the language options and selection, the validation errors,
 * the message and its links, and where the write leads; the implementation shows them, sends
 * `{ blog: { domain, title, email }, language }` (`language` only when the select shows) to the
 * request's route and follows the answer. A refused write answers the classic texts as
 * `data.errors` (`[ { code, message, field } ]`, `field` the id of the field it names, or null);
 * the implementation shows them and keeps the typed values. `page` is the router's page. The page
 * host renders the page title as the top-level heading.
 *
 * `saved` carries the answer of the write.
 */
export default {
	id: 'core/site-new',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	emits: [ 'saved' ],
};

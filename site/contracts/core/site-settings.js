/**
 * Contract of Edit Site's Settings tab of the network admin (`network/site-settings.php`).
 *
 * `data` is the page's router data (wp_admin_get_site_settings()): the document `title` and the
 * `heading` ("Edit Site: <name>", text), the `bodyClasses`, the tab strip (`nav`, see
 * core/site-edit-nav), the `message` of the classic `update=updated` argument (`{ type, text }`,
 * or null), the option rows (`options`: `[ { name, kind, value, ltr } ]`, in the table's order;
 * `kind` is `text` (an input), `textarea`, `readonly` (SERIALIZED DATA, disabled, not posted) or
 * `code` (shown, not posted); `value` is what the classic field holds, text; `ltr` the `ltr`
 * class), the Site Upload Space Quota row of core's upload_space_setting() (`quota`: `{ value,
 * label, unit, description }`, or null), what other {@see 'wpmueditblogaction'} callbacks print
 * (`formHtml`: table rows for LegacyHtml, or null) with its note (`formNote`, text, or null), and
 * the write (`request`: `{ method: 'POST', route }`, the route with `context=network`); or
 * `{ refusal, title }` when the classic screen dies.
 *
 * WordPress decides the rows, their kind, value and class, the message and where the write
 * leads; the implementation shows them, sends `{ option }`, the `option[...]` fields the classic
 * form posts (site-settings/form-state.js classicFields()), to the request's route and follows
 * the answer. A refused write answers the classic text.
 *
 * `saved` carries the answer of the write.
 */
export default {
	id: 'core/site-settings',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	emits: [ 'saved' ],
};

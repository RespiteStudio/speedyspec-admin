/**
 * Contract of Add User of the network admin (`network/user-new.php`).
 *
 * `data` is the page's router data (wp_admin_get_network_user_new()): the document `title` ("Add
 * User"), the `bodyClasses`, the `message` of the classic `update=added` argument (`{ type, markup
 * }`, inline markup whose Edit user link is a path relative to the admin, or null), the `required`
 * texts (`{ message, indicator }`, markup with spans), the form's `fields` in order (`[ { id, name,
 * label, type, maxlength } ]`: Username, `maxlength` 60, and Email; labels text), the static `text`
 * under them, what plugins print on {@see 'network_user_new_form'} (`formHtml`, HTML for LegacyHtml,
 * or null) with its note (`formNote`, text, or null), the `button`'s label and the write (`request`:
 * `{ method: 'POST', route }`, the route with `context=network`); or `{ refusal, title }` when the
 * classic screen dies (`refusal`: `{ status, heading, message }`, text).
 *
 * WordPress decides the fields, the validation errors, the message and its link, and where the
 * write leads; the implementation shows them, sends `{ username, email }` (the typed values of the
 * fields `username` and `email`) to the request's route and follows the answer. A refused write
 * answers the classic texts as `data.errors` (`[ { code, message, field } ]`, `field` the id of the
 * field it names, or null); the implementation shows them all and keeps the typed values. `page` is
 * the router's page. The page host renders the page title as the top-level heading.
 *
 * `saved` carries the answer of the write.
 */
export default {
	id: 'core/network-user-new',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	emits: [ 'saved' ],
};

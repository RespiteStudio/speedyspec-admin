/**
 * Contract of the All Sites confirmations of the network admin
 * (`network/sites.php?action=confirm`): a row action's (`action2` a status action or `deleteblog`,
 * `id`) and the bulk Delete's (`action2=delete_sites`, `ids`).
 *
 * `data` is the page's router data (wp_admin_get_sites_confirm()): the document `title`, the
 * classic `heading` (`{ title }`, "Confirm your action", which the page host renders as the
 * top-level heading), the `message` (`{ markup }`, inline markup), the `warning` (text, or null),
 * the `button`'s label, the `request` it sends (`{ method: 'POST'|'DELETE', route, body }`, the
 * route with `context=network`), the list to go back to (`back`, an admin path), the bulk Delete's
 * `sites` (`[ { id, address } ]`, or null) and the `bodyClasses`; or `{ refusal, title }` when the
 * classic screen dies (`refusal`: `{ status, heading, message }`, text). WordPress decides the
 * texts, the button, the request and where it leads; the implementation shows them, sends the
 * request (a DELETE's body in its query) and follows the answer. Cancel opens `back`. `page` is
 * the router's page.
 *
 * `saved` carries the answer of the request.
 */
export default {
	id: 'core/sites-confirm',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	emits: [ 'saved' ],
};

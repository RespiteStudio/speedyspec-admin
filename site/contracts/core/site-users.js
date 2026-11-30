/**
 * Contract of Edit Site's Users tab of the network admin (`network/site-users.php`).
 *
 * `data` is the page's router data (wp_admin_get_site_users()): the site's `id`, the list's
 * `query` (sent back as `query` with a write), the document `title` and the `heading` ("Edit
 * Site: <name>", text, which the page host shows as the top-level heading), the `bodyClasses`,
 * the tab strip (`nav`, see core/site-edit-nav), the hidden `headings` (`views`, `pagination`,
 * `list`), the `message` of the classic `update=` argument (`{ type, text }`, text, '' for a key
 * classic does not know; or null), the table of the site's users as the Users list gives it
 * (`columns`, `caption`, `classes`, `items`, `noItems`, `views`, `viewsHtml`, `bulkActions`,
 * `search`, `pagination`, `screenOptions`, the role change `roleChange` and the plugins'
 * navigation `extraNav`), what plugins print after the list (`afterListHtml`, HTML for
 * LegacyHtml, or null), the Add Existing User form (`addExisting`: `{ suggest: { enabled, siteId,
 * type, field }, roles: [ { value, label } ], defaultRole }`, or null), the Add New User form
 * (`addNew`: `{ roles, defaultRole, note }`, or null) and the writes (`requests`: `{ add, bulk }`,
 * each `{ method: 'POST', route }` with `context=network`); or `{ refusal, title }` when the
 * classic screen dies (`refusal`: `{ status, heading, message }`, text).
 *
 * WordPress decides which users, columns, views, roles, actions and forms show, the default role,
 * the message and where each write leads; the implementation shows them, reproduces common.js
 * and user-suggest.js (over `GET users/suggest` with the site's `site_id`), and sends:
 *
 * - `requests.add` with `{ mode: 'existing', login, role }` or `{ mode: 'new', username, email,
 *   role }`;
 * - `requests.bulk` with `{ action, users, query }` for a bulk action, `{ action: 'promote', role,
 *   users, query }` for either role change, and a row action's own request (Remove's
 *   `{ action: 'remove', users }`, Send password reset's
 *   `users/{id}/password-reset?context=network`), each at the path WordPress gives, with its
 *   `context=network`.
 *
 * It follows each answer (the tab with its message); Send password reset answers a `message`,
 * shown as a notice. A refused write answers the classic text. `page` is the router's page.
 *
 * Slots `before-table` and `after-table` (inside the list form, before the navigation above the
 * table and after the one below it; also slots for modules) get `{ query }`.
 *
 * `saved` carries each answer of a write.
 */
const tableSlot = {
	props: {
		query: { type: 'Object', required: true },
	},
};

export default {
	id: 'core/site-users',
	// 1.1.0: Send password reset's route documented with its `context=network`.
	version: '1.1.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	slots: {
		'before-table': tableSlot,
		'after-table': tableSlot,
	},
	emits: [ 'saved' ],
};

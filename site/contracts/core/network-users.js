/**
 * Contract of the Users list page of the network admin (`network/users.php`).
 *
 * `data` is the page's router data (wp_admin_get_network_users_list()): the list's `query` (sent
 * back as `query` with a bulk action), the document `title`, the hidden `headings` (`views`,
 * `pagination`, `list`), the heading's Add User (`addNew`: `{ label, path }`, or null), the search
 * subtitle (`searchTitle`, text, or null; and `searchTitleMarkup`, the same subtitle with the term
 * in `<strong>`, inline markup for kit/InlineMarkup, or null), the `messages` of the classic
 * `updated=`/`action=` and `error=` arguments (`[ { type, markup } ]`, a markup that may be empty,
 * as classic prints a plugin action's empty notice), the table (`columns`, `caption`, `classes`,
 * `items`, `noItems`), the `views` (All and Super Admins; and `viewsHtml` when plugins filtered
 * them), `bulkActions`, `search`, `pagination`, the Screen Options (`screenOptions`) and the
 * `bodyClasses`; or `{ query, refusal, title }` when the classic screen dies (`refusal`:
 * `{ status, heading, message }`, text).
 *
 * Each item is `{ id, classes, selectable, checkboxLabel, rowHeaderLabel, username: { login,
 * superAdmin, editUrl, avatar, avatarHtml }, name, nameUnknown, email: { text, href }, registered,
 * sites, rowActions, cells }`: the user's `sites` (`[ { id, label, href, class, actions: [ { key,
 * label, href, classes, html } ] } ]`, a plugin's site action as its `html`, for kit/LegacyHtml),
 * the `rowActions` (`[ { action, label, href, classes, html } ]`, a plugin's as its `html`, inline
 * markup) and the plugins' `cells` (`{ html, error }`).
 *
 * WordPress decides which users, columns, views, sites, actions and messages apply and where each
 * action leads; the implementation shows them, reproduces common.js, opens an action's admin
 * `href` through the router (Edit User, the delete confirmation, Edit Site) or leaves another
 * address to the browser, and sends the bulk route it knows (`POST
 * wp-admin/v1/network/users/bulk` with `context=network`), then follows the answer. `page` is the
 * router's page. The page host renders the page title as the top-level heading; an implementation
 * renders none of its own.
 *
 * The table is shown by core/list-table, with core/list-table-views, core/list-table-search and
 * core/list-table-nav around it.
 *
 * Slots `before-table` and `after-table` (inside the list form, before the navigation above the
 * table and after the one below it; also slots for modules) get `{ query }`.
 *
 * `saved` carries each answer of a bulk action.
 */
const tableSlot = {
	props: {
		query: { type: 'Object', required: true },
	},
};

export default {
	id: 'core/network-users',
	version: '1.0.0',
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

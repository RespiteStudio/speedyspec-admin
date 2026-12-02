/**
 * Contract of the All Sites list page of the network admin (`network/sites.php`).
 *
 * `data` is the page's router data (wp_admin_get_sites_list()): the list's `query` (sent back as
 * `query` with a bulk action), the document `title`, the hidden `headings` (`views`,
 * `pagination`, `list`), the heading's Add Site (`addNew`: `{ label, path }`, or null), the search
 * subtitle (`searchTitle`, text, or null; and `searchTitleMarkup`, the same subtitle with the term
 * in `<strong>` as classic prints it, inline markup for kit/InlineMarkup, or null), the `message` of the classic `updated=` argument
 * (`{ type, markup }`, or null), the table (`columns`, `caption`, `classes`, `items`, `noItems`),
 * the `views` (and `viewsHtml` when plugins filtered them), `bulkActions`, `search`, `pagination`,
 * the plugins' table navigation (`extraNav`: `restrict`, `{ top, bottom, filter }`, and `after`,
 * `{ top, bottom }`, each `{ html, error }`, or null), the Screen Options (`screenOptions`) and the
 * `bodyClasses`; or `{ query, refusal, title }` when the classic screen dies (`refusal`:
 * `{ status, heading, message }`, text).
 *
 * Each item is `{ id, classes, selectable, checkboxLabel, rowHeaderLabel, cells, rowActions }`:
 * `cells.blogname` (`{ url, path, states: [ { key, label } ] }`), `cells.lastupdated` and
 * `cells.registered` (`{ text }`), `cells.users` (`{ count, text, path }`), the plugins' cells
 * (`{ html, error }`), and the row actions `[ { id, label, ariaLabel, path, href, request, markup } ]`.
 *
 * WordPress decides which sites, columns, views, states, actions and messages apply and where
 * each action leads; the implementation shows them, reproduces common.js, opens a row action's
 * `path` (the native confirmations) or leaves its `href` to the browser, and sends the bulk route
 * it knows (`POST wp-admin/v1/network/sites/bulk` with `context=network`), then follows the
 * answer. `page` is the router's page. The page host renders the page title as the top-level
 * heading; an implementation renders none of its own.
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
	id: 'core/sites',
	// 1.1.0: `searchTitleMarkup`, the search subtitle with the term in `<strong>` (additive).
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

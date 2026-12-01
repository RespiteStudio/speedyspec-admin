/**
 * Contract of Edit Site's Themes tab of the network admin (`network/site-themes.php`).
 *
 * `data` is the page's router data (wp_admin_get_site_themes()): `context` (`network`), the
 * site's `id`, the list's `query` (sent back as `list` with a bulk action; the row requests
 * already carry it), the document `title` and the `heading` ("Edit Site: <name>", text, which the
 * page host shows as the top-level heading), Visit and Dashboard (`actions`, also the tab strip's),
 * the tab strip (`nav`, see core/site-edit-nav), the `note` ("Network enabled themes are not shown
 * on this screen.", text), the hidden `headings` (`views`, `pagination`, `list`), the `messages`
 * network/site-themes.php prints (`{ markup, type, dismissible }`), the table as the network
 * Themes list gives it (`columns`, `caption`, `classes`, `items`, `noItems`, `views`, `viewsHtml`,
 * `bulkActions`, `search`, `pagination`, `screenOptions`, `brokenNote`), the `bodyClasses` and
 * `bulkRequest` (`{ method, route }`, the route bulk actions post to); or `{ context, query,
 * refusal, title }` when the classic screen dies (`refusal`: `{ status, heading, message }`,
 * text).
 *
 * Each item is a row as core/network-themes describes it; on this tab its core `actions` are
 * Enable and Disable (no Delete), it has no `update` and no `autoUpdate`, and `activeLabel` names
 * the site's theme ("Active Theme", "Active Child Theme").
 *
 * WordPress decides which themes, columns, views, actions and messages apply, which theme is the
 * site's, and where each write leads; the implementation shows them, reproduces common.js, and
 * sends the requests it is given:
 *
 * - Enable and Disable post their request (`network/sites/{id}/themes/status` with
 *   `context=network`), then follow the answer; in row actions plugins filtered, the classic
 *   Enable and Disable links do the same.
 * - The bulk actions post `bulkRequest` with `{ action, themes, list }`, and follow the answer.
 * - The search (with the site's `id`), the views, the sortable header, the pages and the tabs open
 *   through the router.
 *
 * `page` is the router's page. Plugin hook output (`actionsHtml`, `metaHtml`, `afterHtml`, plugin
 * cells) is shown as classic prints it (kit/LegacyHtml); every other markup through
 * kit/InlineMarkup, and names as text.
 *
 * `saved` carries each answer of a write route.
 */
export default {
	id: 'core/site-themes',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	slots: {},
	emits: [ 'saved' ],
};

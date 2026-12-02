/**
 * Contract of the Themes list page of the network admin (`network/themes.php`).
 *
 * `data` is the page's router data (wp_admin_get_network_themes()): `context` (`network`), the
 * list's `query` (sent back as `list` with a bulk action; the row requests already carry it), the
 * document `title`, the hidden `headings` (`views`, `pagination`, `list`), the `heading` (Add Theme,
 * `{ label, path }` or null, and the search term, or null), the `messages` network/themes.php
 * prints (`{ markup, type, dismissible }`), the table (`columns`, `caption`, `classes`, `items`,
 * `noItems`), the `views` (and `viewsHtml` when plugins filtered them), `bulkActions`, `search`,
 * `pagination`, the Screen Options (`screenOptions`), `brokenNote` (the Broken view's note, text,
 * or null), the `bodyClasses` and `bulkRequest` (`{ method, route }`, the route bulk actions post
 * to); or `{ context, query, refusal, title }` when the classic screen dies (`refusal`: `{ status,
 * heading, message }`, text).
 *
 * Each item is a row as wp_admin_ms_themes_list_row() builds it: `id` (the stylesheet), `name`
 * (text), `classes`, `checkbox` (`{ selectable, label }`), the core `actions` (`{ action, text,
 * ariaLabel, request: { method, route, body }, confirm }`: enable, disable, delete), `actionsHtml`
 * (the row actions after `theme_action_links`, or null), `error` (a broken theme's notice, inline
 * markup, or null), `description` (inline markup), the `meta` line (`{ kind, text, url, ariaLabel }`;
 * the `author` and `parent` entries also `name`, the author's or parent theme's name inside `text`,
 * text) and `metaHtml` (after `theme_row_meta`, or null), `autoUpdate` (`{ enabled, text, toggle: { label,
 * request } or null, nextUpdate, nextUpdateShown, html }`, or null), `update` (the update row:
 * `message` inline markup whose "update now" link is `#`, `version`, `compatible`, `request`,
 * `extraHtml`; or null), `activeLabel` (Site Themes' "Active Theme", or null), `afterHtml`
 * (`after_theme_row` beyond core's update row, table rows, or null) and `cells` (the plugin
 * columns' `{ html, error }`).
 *
 * WordPress decides which themes, columns, views, actions and messages apply, what each action
 * may do, where it leads, and what the update and auto-update texts say; the implementation shows
 * them, reproduces common.js and updates.js, and sends the requests it is given:
 *
 * - Network Enable and Network Disable post their request, then follow the answer.
 * - Delete asks the action's `confirm`; Delete and "update now" run one package job per theme
 *   (the request's route, `themes/delete` and `themes/update` with `context=network`) through the
 *   shared package queue, and announce updates.js's `wp-theme-*` events; the answer's fresh `row`,
 *   `views` and `menuCounts` are shown. A job that answers `fs_credentials_required` opens
 *   core/filesystem-credentials with the answer's `form`.
 * - The bulk actions `update-selected` and `delete-selected` run a job per checked row (Delete
 *   after updates.js's network question); the others post `bulkRequest` with the checked
 *   stylesheets and `list`, and follow the answer.
 * - The auto-updates toggle posts its request and shows the answer (`enabled`, `text`,
 *   `nextUpdate`, `nextUpdateShown`).
 * - The search, the views, the sortable header and the pages open through the router.
 * - While a package job runs or waits, leaving the page asks updates.js's question.
 *
 * `page` is the router's page. The page host renders the page title as the top-level heading; an
 * implementation renders none of its own. Plugin hook output (`actionsHtml`, `metaHtml`,
 * `afterHtml`, `update.extraHtml`, `autoUpdate.html`, plugin cells) is shown as classic prints it
 * (kit/LegacyHtml); every other markup through kit/InlineMarkup, and names as text.
 *
 * `saved` carries each answer of a write route.
 */
export default {
	id: 'core/network-themes',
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

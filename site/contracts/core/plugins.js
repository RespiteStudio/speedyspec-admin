/**
 * Contract of the Plugins list page (`plugins.php`).
 *
 * `data` is the page's router data (wp_admin_get_plugins_list()): `context` (`site`, or `network`
 * for the network admin's copy, `network/plugins.php`, 1.3.0), the list's
 * `query` (sent back as `list` with an activation, a deactivation, a bulk action or Clear List, and
 * as `query` with an update or a delete), the document `title`, the hidden `headings` (`views`,
 * `pagination`, `list`), the `heading` (Add Plugin and the search), the `messages` plugins.php
 * prints in its header (`{ markup, type, dismissible, scrape }`: `scrape.path` is the classic error
 * output of a fatal activation, an admin path shown in a frame that runs no script), the table
 * (`columns`, `caption`, `classes`, `items`, `noItems`), the `views` (and `viewsHtml` when plugins
 * filtered them), `bulkActions`, `search`, `pagination`, `recent` (Clear List, or null),
 * `tablenavNote` (the Must-Use and Drop-ins note, inline markup, or null), `preHtml` (what
 * `pre_current_active_plugins` printed, or null), the Screen Options (`screenOptions`) and the
 * `bodyClasses`; or `{ context, query, refusal, title }` when the classic screen dies (`refusal`:
 * `{ status, heading, message }`, text).
 *
 * Each item is a row as wp_admin_plugins_list_row() builds it: `id` (the row's `data-slug`),
 * `file` (`data-plugin`), `slug`, `classes`, the checkbox (`selectable`, `checkboxDisabled`,
 * `checkboxLabel`), `rowHeaderLabel`, `name`, `description` (inline markup), `version`, `author`,
 * the core `actions` (`{ action, text, ariaLabel, htmlId, request, disabled, reason, confirm }`),
 * `actionsHtml` (the row actions after `plugin_action_links`, or null), the `meta` line and
 * `metaHtml` (after `plugin_row_meta`, or null), `afterMetaHtml` (`after_plugin_row_meta`, or null),
 * `dependencies` (`requires`, `requiredBy`, `error`), `autoUpdate` (the auto-updates cell, or null),
 * `update` (the update row: `message` inline markup whose "update now" link is `#`, `detailsSlug`,
 * `version`, `request`, `compatible`, `extraHtml`; or null), `incompatible` (inline markup, or null),
 * `paused` (`{ text, error }`, or null), `afterHtml` (`after_plugin_row` beyond core's update row,
 * table rows, or null) and `cells` (the plugin columns' `{ html, error }`).
 *
 * WordPress decides which plugins, columns, views, actions and messages apply, what each action may
 * do, where it leads, and what the update and auto-update texts say; the implementation shows them,
 * reproduces common.js and updates.js, and sends the routes it is given:
 *
 * - Activate, Deactivate and Resume post their request with `list`, then follow the answer (or the
 *   `data.redirect` of `plugin_activation_fatal`).
 * - Delete asks the action's `confirm`; Delete and "update now" run one package job per plugin
 *   (`POST plugins/delete`, `POST plugins/update`, with `screen: 'plugins'` and `query`) through
 *   the shared package queue, and announce updates.js's events; the answer's fresh `row`, `views`
 *   and `menuCounts` are shown. A job that answers `fs_credentials_required` opens
 *   core/filesystem-credentials with the answer's `form`.
 * - The bulk actions `update-selected` and `delete-selected` run a job per checked row; the others
 *   post `plugins/bulk` with the checked files and follow the answer.
 * - The auto-updates toggle posts its request and shows the answer (`enabled`, `text`,
 *   `nextUpdate`); Clear List deletes `plugins/recent` and follows the answer.
 * - "View details", "View version details" and a dependency's link open core/plugin-information;
 *   its footer button (1.1.0) sends the request the information's `button` gives: Install Now and
 *   Update Now as package jobs (`POST plugins/install`, `POST plugins/update`, with `screen:
 *   'plugins'` and `query`) the footer waits for, then the dialog reads again; Activate posts with
 *   `list` and follows the answer.
 * - Typing in the search navigates after a pause, with the view kept, in place (1.1.0: the
 *   router's `inPlace`; the page stays mounted with the field's text and focus and the queue, and
 *   takes the search's data).
 * - While a package job runs or waits, leaving the page asks updates.js's "Updates may not
 *   complete if you navigate away from this page." (1.1.0): on `beforeunload`, and through the
 *   page host's `pageState` (dirty, and the leave warning the router asks before it navigates).
 * - Fresh data for the address shown (a live search, a filtered toggle's read again, a reload)
 *   replaces every row a job's answer showed, except a row whose package job still waits or runs
 *   (1.2.0).
 *
 * With `context` `network` (1.3.0) the page is the network admin's list: its screen ID is
 * `plugins-network` (Screen Options are saved there, in the network context) and its address
 * `/wp-admin/network/plugins.php`; the routes it builds itself (`plugins/bulk`, `plugins/recent`,
 * `plugins/information`) carry `context=network`; the requests WordPress gives (row actions,
 * the update row, the auto-updates toggle) already carry it, and the paths it gives (`addNew`,
 * the views, the pagination) are the network's. A write's answer has the same shape there.
 *
 * `page` is the router's page. The page host renders the page title as the top-level heading; an
 * implementation renders none of its own. Plugin hook output (`preHtml`, `actionsHtml`,
 * `metaHtml`, `afterMetaHtml`, `afterHtml`, `update.extraHtml`, `autoUpdate.html`, plugin cells)
 * is shown as classic prints it (kit/LegacyHtml); every other markup through kit/InlineMarkup.
 * A relative `*.php` link in plugin output opens through the router (1.2.0: the router's one
 * link rule, also for a link whose `target` is `_self`, `_top` or `_parent`), resolved against the
 * admin address shown, as the browser resolves it.
 *
 * `saved` carries each answer of a write route.
 */
export default {
	id: 'core/plugins',
	// 1.1.0: the information dialog's footer, the live search in place, and leaving with package jobs asks first.
	// 1.2.0: plugin output's relative links open through the router; fresh data replaces finished jobs' rows.
	// 1.3.0: the list runs in the network admin from its data's `context`.
	version: '1.3.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	slots: {},
	emits: [ 'saved' ],
};

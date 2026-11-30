/**
 * Contract of Site Health (`site-health.php`): its Status tab, its Info tab and its plugin tabs.
 *
 * `data` is the page's router data (wp_admin_get_site_health()): the document `title`, the
 * `heading`, the `bodyClasses`, the `tab`, the `tabs` (`{ classes, inline: [ tab ], more: [ tab ] }`,
 * each tab `{ slug, label, path, current }`, `path` relative to `wp-admin/`), the `notice` (null, or
 * `{ type, markup }`, inline markup: the HTTPS update's), the `storedProgress` (the stored counts'
 * score: `{ counts, progress, label, hasResults }`), the `status` of the Status tab (null on any
 * other tab: `{ direct: [ result ], async: [ plan ] }`), the `info` of the Info tab (null
 * otherwise: `{ sections, copyText, sizes }`), the `tabHtmlBefore` (on the Info tab, what
 * `site_health_tab_content` printed before core's own callback, which prints the classic Info
 * body; null otherwise) and the `tabHtml` (what `site_health_tab_content` printed, on the Info tab
 * after core's callback; or null); or
 * `{ failed: true }` when the screen could not be prepared.
 *
 * A result is `{ test, label, status, badge: { label, color }, description, actions, core,
 * requests }`: a core result's markup is safe, its admin links relative; a plugin's is as the test
 * gave it. A plan is `{ key, label, run, path, headers, core }`, `run` `route` (the test route,
 * `wp-admin/v1/site-health/tests/{key}`), `rest` (a plugin's REST route under this site) or null
 * (a test that only an Ajax handler runs).
 *
 * WordPress decides which tests run and their results, the plans, the tabs and which is current,
 * the title, the notice, which links are requests and the score; the implementation shows them
 * and reproduces site-health.js:
 *
 * - The direct results show at once; once the screen assets are ready, each asynchronous test runs
 *   in turn by its plan, `path` requested with the plan's `headers`; null, or a failed request, is
 *   classic's "A test is unavailable" issue. Each async result and failure issue goes through
 *   `wp.hooks.applyFilters( 'site_status_test_result', … )` when a plugin loaded `wp-hooks`. A
 *   result is shown only when it is valid as validateIssueData() checks it.
 * - Each counted issue sets the menu's bubble (`frameChannel.setMenuCounts( { 'site-health.php':
 *   critical } )`). Once all have answered, the counts are posted (`POST
 *   wp-admin/v1/site-health/result` `{ counts }`) and the answer's `progress` and `label` are the
 *   ring's offset, `green` or `orange`, the label and, at 100, the all-clear block; its
 *   `menuCounts` go to the frame. A failed post is said in a notice and the ring keeps loading.
 *   With no test at all, `storedProgress` is shown without a post. On every other tab (Info and
 *   plugin tabs) `storedProgress` is shown as soon as the tab loads, as recalculateProgression()
 *   on load (the ring hidden when nothing is stored); on Info it is shown again after classic's
 *   delay when the directory sizes took more than 3 seconds.
 * - A core result's description and actions are inert (kit/InertHtml); a plugin's are shown as
 *   classic prints them, their scripts run (kit/LegacyHtml), as are `tabHtmlBefore` and `tabHtml`:
 *   the Info tab shows `tabHtmlBefore`, then its body, then `tabHtml`, in classic's order. A
 *   core Info section's description is inert, a plugin's runs. A click on a link
 *   listed in a result's `requests` posts its `request` under `wp-admin/v1` and opens the answer's
 *   `redirect` through the router.
 * - The accordions, Passed tests and the ellipsis button's menu open and close as classic's do.
 *
 * `page` is the router's page. The page host renders the page title as the top-level heading; the
 * implementation renders none of its own (core/frame), and its header is the classic one without
 * the `h1`.
 *
 * Slots `before-content` and `after-content` (also slots for modules) get `{ data }`.
 *
 * 1.0.0: `tabHtmlBefore` was added to `data` before the contract's release (the Site Health batch's
 * own review), so 1.0.0 includes it; a pre-release build of the branch without it is not 1.0.0.
 */
const pageSlot = {
	props: {
		data: { type: 'Object', required: true },
	},
};

export default {
	id: 'core/site-health',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: false },
	},
	slots: {
		'before-content': pageSlot,
		'after-content': pageSlot,
	},
	emits: [],
};

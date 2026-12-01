/**
 * Contract of Export (`export.php`).
 *
 * `data` is the page's router data (wp_admin_get_export()): the document `title`, the
 * `bodyClasses`, `download` (`{ action, hidden }`: the path of the classic file handler, relative
 * to the admin, and its fixed fields, `download` `true`), the `choices` (`{ value, label, filters }`
 * in WordPress's order: All content, Posts, Pages, each post type that is not built in and can be
 * exported, Media; `filters` is `posts`, `pages`, `attachment` or null), the options of the filters
 * (each `{ value, label }`, text): `categories`, `authors` (`{ posts, pages }`), `months`
 * (`{ post, page, attachment }`, without the form's "&mdash; Select &mdash;") and `statuses`, and
 * `filtersHtml` (what `export_filters` printed, or null); or `{ failed: true }` when the screen
 * could not be prepared. WordPress decides the choices, the options, the download's target and its
 * fixed fields.
 *
 * The implementation shows the classic screen's content inside the page host's `.wrap` and `h1`:
 * the intro and `form#export-filters`, a GET to `download.action` resolved against the admin of
 * the site shown, with the classic fields, ids and names, every filter field kept in the form
 * while the filters of the other choices are hidden (export_add_js()), `filtersHtml` inside the
 * form as classic prints it, its scripts run (kit/LegacyHtml), and Download Export File. The form
 * submits into a hidden `iframe[name="detached-export-download"]`, so that the download is the
 * classic handler's and adds no history entry. A document that frame loads (classic's wp_die()
 * page) is said as text in an error notice. The page has no route of its own.
 *
 * `page` is the router's page. The page host renders the page title as the top-level heading; an
 * implementation renders none of its own.
 */
export default {
	id: 'core/export',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	slots: {},
	emits: [],
};

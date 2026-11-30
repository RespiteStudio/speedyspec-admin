/**
 * Contract of the personal data request pages: Export Personal Data (`export-personal-data.php`)
 * and Erase Personal Data (`erase-personal-data.php`), one contract for both.
 *
 * `data` is the page's router data (wp_admin_get_privacy_requests()): the request `type`
 * (`export_personal_data` or `remove_personal_data`), the document `title`, the `intro` (text),
 * the `bodyClasses`, the add form's texts (`form`: `heading`, `userLabel`, `confirmHeading`,
 * `confirmLabel`, `submit`), the `list` (its `query`, sent back as `query` with each write; the
 * hidden `headings`; `columns`, `caption`, `classes`, `views`, `viewsHtml`, `bulkActions`, `search`,
 * `pagination` and `screenOptions` as the shared list-table contracts take them; the rows, `items`;
 * `noItems`), the number of exporters or erasers (`runners.count`) and the rows' state texts
 * (`labels`); or `{ failed: true }` when the list could not be read. Each row carries its `id`,
 * `email` (text), `mailto`, its checkbox and row header labels, `rowClasses`, its `status` (`key`,
 * `label`, `date`), `requested`, its `nextStep` (`waiting`, `send-export`, `erase`, `retry` or
 * `remove`, with its ready-made route call), its row `actions` (`download`, `forceErase`,
 * `complete` with its route call and label) and the plugin columns' `cells`. WordPress decides the
 * rows, views, counts, statuses and dates, each row's next step and row actions, the runners'
 * number, the notices of every write and the export file's URL.
 *
 * The implementation shows the classic screen inside the page host's `.wrap` and `h1`: the intro,
 * `hr.wp-header-end` and the notices area where settings_errors() prints, the add form
 * (`form.wp-privacy-request-form`), the views, the search form (`form.search-form`) and the list
 * (core/list-table, with core/list-table-views, core/list-table-search and core/list-table-nav).
 * Core cells follow the classic table's columns; plugin cells are their HTML (kit/LegacyHtml).
 * Its writes are the `wp-admin/v1/privacy/requests` routes: Send Request, the bulk actions,
 * Complete request, Remove request and Retry post theirs and show the answer's notices
 * (`{ type, code, markup }`) and its `list` in place, the address unchanged. The exporter and
 * eraser runs reproduce privacy-tools.js, one route call per page of each runner, and the results
 * row after the request's row; a last export answer's http(s) `url` is followed. Views, search,
 * sorting and paging are addresses the router reads.
 *
 * `page` is the router's page. The page host renders the page title as the top-level heading; an
 * implementation renders none of its own.
 */
export default {
	id: 'core/privacy-requests',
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

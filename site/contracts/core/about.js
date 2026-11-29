/**
 * Contract of the About pages (`about.php`, `credits.php`, `freedoms.php`, `privacy.php` and
 * `contribute.php`, in the site, network and user admins): the shared header with its tab strip,
 * and the tab the data names.
 *
 * `data` is the page's router data (wp-includes/admin/about-page.php):
 *
 * - `tab`: `about`, `credits`, `freedoms`, `privacy` or `contribute`; `context`: `site`,
 *   `network` or `user`; `title`: the document title; `bodyClasses`: the classic body class
 *   (`about-php`, `credits-php`, …);
 * - `heading`: `{ title, inPage: true }`. The heading is the page's own `h1` (the header
 *   renders it, with `tabindex="-1"`, which the page host focuses after navigation). Because the
 *   host renders none, an implementation must render exactly one `h1`, with `tabindex="-1"`, and
 *   a part in the `before-content` slot must not render an `h1`;
 * - `about` only: `release` and `version` (`{ display, major }`), `releaseLinks`
 *   (`{ releaseNotes, fieldGuide, releasePage }`, absolute URLs, `esc_url_raw()`'d: the site
 *   renders them through the DOM) and `returnLinks` (1 or 2 of
 *   `{ path, label }`, in the classic order, `path` relative to `wp-admin/`);
 * - `credits` only: `credits`, null or `{ blocks: [ { id, groups } ] }`, `id` one of `core`,
 *   `props`, `translators` and `libraries`;
 * - `freedoms` only: `links`, `{ plugins, themes }`, each `{ path }` (an admin page) or `{ url }`
 *   (WordPress.org's, for a user who may not manage them).
 *
 * WordPress decides the version, what is shown to whom and where the Plugins and Themes links
 * lead; the implementation shows them, with the classic screens' strings.
 *
 * Slots `before-content` and `after-content` (also slots for modules) get `{ data }`.
 */
const contentSlot = {
	props: {
		data: { type: 'Object', required: true },
	},
};

export default {
	id: 'core/about',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	slots: {
		'before-content': contentSlot,
		'after-content': contentSlot,
	},
	emits: [],
};

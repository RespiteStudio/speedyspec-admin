/**
 * Contract of My Sites (`my-sites.php`, multisite): the user's sites, the Primary Site choice and
 * Add New Site.
 *
 * `data` is the page's router data (wp_admin_get_my_sites()):
 *
 * - `title`, `bodyClasses`;
 * - `signUp`: Add New Site (`{ href, label }`, the filtered `wp_signup_location`), or null when
 *   registration does not allow new sites;
 * - `empty`: `{ markup }`, classic's notice when the user is a member of no site (inline markup),
 *   or null;
 * - `primary`: the Primary Site row, `{ kind, options, selected, label, text }`: `kind` `select`
 *   (`options`: `[ { value, label } ]`, the sites' addresses), `text` (the only site's address)
 *   or `none` ("Not available"); `selected` the primary site, after WordPress repaired one out of
 *   sync with the list;
 * - `sites`: `[ { id, name, visitUrl, dashboardPath, actionsHtml, optionsHtml } ]`, each read in
 *   its site: `name` text, `visitUrl` its home, `dashboardPath` its admin-site address or null
 *   when the user may not read it there, `actionsHtml` the links a plugin's
 *   `myblogs_blog_actions` made (or null), `optionsHtml` what `myblogs_options` gave (or null);
 * - `globalHtml` (`myblogs_options` for `global`, shown under "Global Settings") and
 *   `allBlogsHtml` (`myblogs_allblogs_options`), or null;
 * - `showSave`: whether Save Changes shows; `note`: whether plugin output shows.
 *
 * Or `{ error: { kind: 'die', message } }` on a single site ("Multisite support is not
 * enabled."), or `{ failed: true }` when the screen could not be prepared.
 *
 * WordPress decides all of the above and the save: Save Changes posts the chosen site to
 * `POST wp-admin/v1/my-sites/primary` (`{ blog }`), which answers `{ notices, data }` ("Settings
 * saved." and the page again) or refuses (a site that does not exist, or one the user is not a
 * member of). An implementation:
 *
 * - shows the classic markup inside the page host's `.wrap`: Add New Site
 *   (`a.page-title-action`), `hr.wp-header-end`, then `form#myblogs` with the Primary Site
 *   `form-table`, `allBlogsHtml`, `ul.my-sites.striped` (the global settings, then each site's
 *   `li`: its name in an `h2`, `p.my-sites-actions` with Visit | Dashboard or `actionsHtml`,
 *   then `optionsHtml`), and Save Changes when `showSave`; or classic's error notice for `empty`;
 * - shows the answer's notices and its page, or the refusal's text in a page notice;
 * - without a select (one site), posts nothing on Save and reads the page again, as classic
 *   reloads.
 *
 * `page` is the router's page. The page host renders the page title as the top-level heading; an
 * implementation renders none of its own. Plugin output goes through kit/LegacyHtml (trusted
 * plugin output, its scripts run), beside the note that this screen does not save the fields
 * plugins add; `empty` through kit/InlineMarkup; the other texts are text.
 *
 * `saved` carries each answer of a write route.
 */
export default {
	id: 'core/my-sites',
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

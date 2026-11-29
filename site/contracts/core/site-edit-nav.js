/**
 * Contract of the Edit Site tab strip of the network admin: what `network/site-info.php`,
 * `site-users.php`, `site-themes.php` and `site-settings.php` print under their heading
 * (network_edit_site_nav(), `p.edit-site-actions` and `nav.nav-tab-wrapper`).
 *
 * `nav` is the page data's `nav` (wp_admin_site_edit_nav()): `{ title, actions, tabs }`.
 * - `title`: "Edit Site: <name>", text. The page host shows the page's heading; the strip does
 *   not repeat it.
 * - `actions`: Visit and Dashboard, `[ { label, href } ]`, `href` an absolute URL.
 * - `tabs`: `[ { id, label, path, current, native } ]`, in the order of
 *   {@see 'network_edit_site_nav_links'}, only those the user may open. `path` is relative to the
 *   admin (`network/site-info.php?id=2`); `current` marks the tab shown; `native` says whether
 *   the admin site shows that address natively. A tab that is not native (Site Themes until it is
 *   converted, a plugin's) opens its classic screen in the frame.
 *
 * WordPress decides which tabs show, their order, labels, addresses, the current tab and which
 * are native; the implementation shows them and opens a tab through the router.
 *
 * The part is shared: every Edit Site tab uses it, so it is never in a session's `components`
 * list of one page.
 */
export default {
	id: 'core/site-edit-nav',
	version: '1.0.0',
	props: {
		nav: { type: 'Object', required: true },
	},
	slots: {},
	emits: [],
};

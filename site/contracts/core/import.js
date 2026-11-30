/**
 * Contract of Import (`import.php`).
 *
 * `data` is the page's router data (wp_admin_get_import()): the document `title`, the
 * `bodyClasses`, `invalid` (`{ markup }`, the classic error for `import.php?invalid=<id>`, inline
 * markup, or null), the `importers` (the rows, in WordPress's order), `none` ("No importers are
 * available." without rows, else null), `directoryLink` (`{ markup }`, the plugin directory
 * sentence for a user who may install plugins, else null) and `filtersHtml` (what `import_filters`
 * printed, or null); or `{ failed: true }` when the screen could not be prepared.
 *
 * Each row is wp_admin_importer_row()'s: `id`, `name` and `description` (inline markup, as
 * register_importer() and WordPress.org give them), `action` and `details`:
 *
 * - `action.kind` `run`: `{ label, ariaLabel, path }`, the registered importer's screen
 *   (`admin.php?import=<id>`, relative to the admin), which stays classic in the frame;
 * - `activate`: `{ label, ariaLabel, request }`, an installed importer plugin, activated from
 *   Import (`request`: `{ method, route, body }`, `POST plugins/activate`);
 * - `install`: `{ label, ariaLabel, slug, request }`, a popular importer not installed
 *   (`POST plugins/install` with `screen: 'import'`);
 * - `text`: `{ label, ariaLabel: null, markup }`, on a subsite: install importers from the main
 *   site (inline markup).
 *
 * `details` is `{ slug, ariaLabel }` (Details opens the plugin information on the slug), or null.
 * `ariaLabel`s are text with the raw importer name, as classic's attributes hold them.
 *
 * WordPress decides the rows, their order, actions, labels and requests, whether Install Now,
 * Details and the directory sentence show, the invalid importer's message and where an invalid
 * importer goes (router redirects); the implementation shows them, reproduces updates.js's
 * importer install, and sends the requests it is given:
 *
 * - Install Now queues the row's request through the shared package queue, with updates.js's
 *   texts ("Installing...") and events. The answer's `importer` (`{ slug, action }`, built from
 *   the installed plugin's header) replaces the action of the row whose `action.slug` or
 *   `details.slug` it names, and its Details goes. A success notice reads "Importer installed
 *   successfully. Run importer", whose link runs the row's new request;
 *   `wp-importer-install-success` is triggered and "Installation completed successfully." spoken.
 *   A failure shows "Installation failed: %s" in a notice and Install Now again, and triggers
 *   `wp-importer-install-error`. A job that answers `fs_credentials_required` opens
 *   core/filesystem-credentials; cancelled, Install Now comes back and "Update canceled." is
 *   spoken.
 * - Run Importer of an installed importer posts its request and follows the answer through the
 *   router (the importer's screen, classic, in the frame); of a registered importer it opens its
 *   path.
 * - Details opens core/plugin-information on the slug; its footer's Install Now runs the row's
 *   install.
 *
 * `page` is the router's page. The page host renders the page title as the top-level heading; an
 * implementation renders none of its own. Plugin hook output (`filtersHtml`) is shown as classic
 * prints it (kit/LegacyHtml); every other markup through kit/InlineMarkup, so that an importer's
 * name or description runs nothing.
 *
 * `saved` carries each answer of a write route.
 */
export default {
	id: 'core/import',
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

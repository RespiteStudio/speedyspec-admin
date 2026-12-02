/**
 * Contract of Upgrade Network of the network admin (`network/upgrade.php`).
 *
 * `data` is the page's router data (wp_admin_get_network_upgrade()): `context` (`network`), the
 * document `title`, the `bodyClasses`, `needsUpdate` (whether "Database Update Required" shows),
 * `texts` (`heading`, `updateHeading`, `updateMessage`, `patience`), `pluginHtml` (what plugins
 * print on `wpmu_upgrade_page`, or null), `request.route` (the batch route, relative to
 * `wp-admin/v1/`, with `context=network`) and `labels` (`upgrade`, `done`, `next`); or
 * `{ context, refusal, title }` when the classic screen refuses (`refusal`: `{ status, heading,
 * message }`, text).
 *
 * WordPress decides whether the update notice shows, every text and label, and each batch: its
 * sites, the next offset, whether it is done, and the failure's text. The implementation shows
 * them and drives the requests:
 *
 * - Upgrade Network posts `{ offset: 0 }` to `request.route`, then each answer's `next` until an
 *   answer is `done` (`labels.done`), as classic's `upgrade.php?action=upgrade&n=` pages do, with
 *   no pause between them. Each answer's `sites` (`{ id, url }`) are listed, their URLs as text.
 * - The route's failure (500 `network_upgrade_failed`: its `message` is classic's warning, inline
 *   markup, and `data.sites` the sites requested) lists those sites, shows the warning and stops.
 * - A request that gets no other answer says WordPress's message and offers `labels.next`, which
 *   posts the same offset again.
 *
 * `page` is the router's page. The page host renders the page title as the top-level heading
 * (`texts.heading` is the same text); an implementation renders none of its own. `pluginHtml` is
 * shown as classic prints it (kit/LegacyHtml), until the upgrade starts; the failure through
 * kit/InlineMarkup; everything else as text.
 */
export default {
	id: 'core/network-upgrade',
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

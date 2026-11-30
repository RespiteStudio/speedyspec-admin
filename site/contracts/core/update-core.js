/**
 * Contract of WordPress Updates (`update-core.php`, and `network/update-core.php` on a network).
 *
 * `data` is the page's router data (wp_admin_get_update_core()): `title` ("WordPress Updates"),
 * `bodyClasses` (`update-core-php`), `context`, `intro` (text), `notices` (`{ type, markup,
 * dismissible }`: the deferred translations and the saved auto-update notices of the query),
 * `lastChecked` (`currentVersion` text, `markup`, `checkAgain: { path, label }`), the sections
 * (`core`, and `plugins`, `themes`, `translations`, each null for a user who may not update them),
 * `preambleHtml` (what `core_upgrade_preamble` printed, or null) and `labels`; or `{ failed: true }`
 * when the screen could not be prepared.
 *
 * The core section (`core`): `autoUpdates` (`message`, `status` inline markup, `toggle: { id,
 * label, request }` or null, `afterHtml`), `heading`, `notice` (the backup warning, or null),
 * `offers` and `hidden` (each `{ key, message, notes, hints, buttons }`, a button `{ name, label,
 * primary, request }`), `hiddenLabels` (`show`, `hide`) and `footer`.
 *
 * WordPress decides which offers show and in what order, their texts, their buttons and the
 * requests they send, the auto-update status and its switch, the last-checked line and Check
 * again's address, where every write leads and what it says; the implementation shows them in the
 * classic markup and sends the requests it is given:
 *
 * - Check again opens its path through the router.
 * - Update and Re-install (`name` `upgrade`) post their request. While it runs the page shows
 *   "Update WordPress", its buttons are disabled, and leaving asks updates.js's "Updates may not
 *   complete if you navigate away from this page.". An `fs_credentials_required` answer opens
 *   core/filesystem-credentials with the answer's `form`: submitted, the request is sent again with
 *   the fields as one `credentials` object (its `version` and `locale` stay in the body, as
 *   classic's hidden fields); cancelled, "Update canceled." is spoken and the page is as before. A
 *   success shows the answer's `log`, then its `messages`, then follows its `redirect`; an error
 *   shows its `data.log`, its message, then its `data.failed` when there is one.
 * - Hide this update and Bring back this update (`dismiss`, `undismiss`) post their request and
 *   follow the answer; Show hidden updates toggles the hidden list, as dismissed_updates()'s script.
 * - The auto-update switch posts its request and follows the answer.
 *
 * `page` is the router's page. The page host renders the page title as the top-level heading; an
 * implementation renders none of its own. Plugin hook output (`preambleHtml`,
 * `autoUpdates.afterHtml`) is shown as classic prints it (kit/LegacyHtml); every other markup
 * through kit/InlineMarkup.
 *
 * `saved` carries each answer of a write route.
 */
export default {
	id: 'core/update-core',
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

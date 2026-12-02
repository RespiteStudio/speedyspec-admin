/**
 * Contract of the `update.php` actions that print a page (`update.php?action=<action>`, and
 * `network/update.php?action=<action>` on a network): `update-selected`, `upgrade-plugin`,
 * `activate-plugin`, `install-plugin`, `upload-plugin`, `upgrade-theme`, `update-selected-themes`,
 * `install-theme` and `upload-theme`.
 *
 * `data` is the page's router data (wp_admin_get_update_action()): `title` (the page's heading,
 * also `heading.title`), `bodyClasses` (`update-php`), `action`, `kind` (`plugin` or `theme`),
 * `view` (`bulk`, `single`, `install`, `upload` or `reactivate`), `confirmed` (whether the link's
 * nonce is the action's own), `expired` (`{ markup }`, the expired-link text, when not
 * confirmed), `refusal` (`{ markup }`, when the item cannot be read), `jobs` (`{ key, name,
 * request }`, a plugin update's with `slug`; a request `{ method, path, body }`; the reactivation's
 * body carries the link's `nonce`), `labels` (`run`: the bulk skin's strings; `install`: `success`,
 * `activate` (a plugin's `key`, `label` and `request`: Activate Plugin, or Network Activate on a
 * network, whose `request` is null in the network admin) and the theme's `activate` and `preview`,
 * or in the network admin only its `networkEnable` (`{ label, path }`); `reactivate`: `success`,
 * `failure` and `frameTitle`, the error output frame's title), `completeActions` and
 * `failedActions` (`{ key, label, path, url, ariaLabel }`, `ariaLabel` the skin's screen reader
 * text or null) and `autoStart`; or `{ failed: true }` when the page could not be prepared.
 *
 * WordPress decides the title, the items, whether the link is confirmed, the expired-link and
 * refusal texts, each job's request, the run's texts and the complete actions; the implementation
 * shows them in the classic markup and sends the requests it is given:
 *
 * - With `autoStart`, the jobs start once the page is shown, one at a time (as the classic GET runs
 *   its upgrader on load), and leaving while they run asks updates.js's question. Without it,
 *   nothing is sent: the expired-link text, or the refusal, shows instead.
 * - `bulk`: the bulk skin's texts per item (the same view as WordPress Updates' runs), then, after
 *   the last job, "All updates have been completed." and the last answer's `completeActions` (the
 *   data's until one comes). `single`: each item's upgrader lines (the answer's `log`), or its log
 *   and error message, then `completeActions` after a success, `failedActions` after a failure.
 *   `install`: the install's success text and the actions whose labels are given: a plugin's
 *   Activate posts the label's request with the answer's `plugin`, or, without a request (Network
 *   Activate in the network admin), opens the answer's `activate.networkPath` through the router; a
 *   theme's Live Preview and Activate from the answer; a theme's Network Enable opens its path;
 *   then `completeActions`. `upload`: the upload's result (its log, its actions, or the overwrite
 *   comparison with Replace and Cancel), as Add Plugins and Add Themes show it. `reactivate`:
 *   `labels.reactivate.success`, or `labels.reactivate.failure` and the error output
 *   (`data.scrape` of a `plugin_activation_fatal` answer) in a frame that runs no script.
 * - An `fs_credentials_required` answer opens core/filesystem-credentials: submitted, the job is
 *   sent again with the fields as one `credentials` object; cancelled, "Update canceled." is spoken
 *   and the jobs left are dropped. updates.js's `wp-plugin-update-*`, `wp-theme-update-*` and
 *   `credential-modal-cancel` events are triggered with the classic shape for the update jobs.
 * - A complete action with a `path` opens through the router; one with a `url` is a plain link; an
 *   `ariaLabel` is the link's `aria-label`.
 *
 * `page` is the router's page. The page host renders the page title (or `data.heading.title`) as
 * the top-level heading; an implementation renders none of its own. Every markup WordPress gives
 * is shown through kit/InlineMarkup, but what plugins filter into an upload's actions
 * (kit/LegacyHtml, through the upload result).
 *
 * `saved` carries each answer of a write route.
 */
export default {
	id: 'core/update-package',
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

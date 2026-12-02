/**
 * Contract of Network Setup: `network.php` in a site's admin, which creates a network on a single
 * site, and `network/setup.php` in the network admin, which shows the configuration for reference.
 *
 * `data` is the page's router data (wp_admin_get_network_setup()): `context` (`site` or
 * `network`), the document `title`, `heading` (`{ title }`, the classic `h1`), the `bodyClasses`,
 * `step` (1 or 2), the step's `state`, `installRoute` (on step 1 the install route, relative to
 * `wp-admin/v1/`; else null) and the step's `texts`; or `{ context, refusal, title }` when the
 * classic screen refuses (`refusal`: `{ status, heading, message }`, the message inline markup).
 *
 * Step 1's `state` (wp_admin_network_step1_state()): `blocked` (null, `constant` or `plugins`)
 * with `blockedNotice` (`{ type, message }`) and `blockedNote`, when the form is not shown; else
 * `errors` (the install's messages), `addresses` (`mode` `choice` with the `examples`, or `fixed`
 * with `fixed`: `{ reason, label, message, warning }`), `www` (`{ message }` or null),
 * `serverAddress`, `apache` (`{ type, message }` or null), `subdirectoryWarning` and `defaults`
 * (`{ sitename, email, subdomain_install }`).
 *
 * Step 2's `state` (wp_admin_network_step2_state()): `error`, `origin` (`posted` after the
 * install, `reference` on a network, `existing` on a single site whose network tables exist),
 * `caution` (null when "Enabling the Network" is not shown), `wpconfig` (`{ path, instruction,
 * label, rules }`), `keysMissing` (`{ count, description, salts }` or null), `server` (`iis`,
 * `nginx` or `apache`), `serverInstruction`, `serverLabel`, `serverRules`, `serverRulesId`,
 * `subdirectoryWarning` (whether it shows), `homePath` and `loginUrl` (null on a network).
 *
 * WordPress decides the step, whether the form is blocked, the address choice and its reasons,
 * the server address, the defaults, every rule block and text. The implementation shows them:
 *
 * - Step 1's form (when not blocked): the address choice (only in `choice` mode), the network
 *   title and admin email, and Install. Install posts `{ subdomain_install, sitename, email }`
 *   (`subdomain_install` only in `choice` mode, as classic's form) to `installRoute`, and shows
 *   the answer, which is the page data of the step classic prints next: step 2 after the install,
 *   or step 1 again with the errors. The typed values stay on step 1. A failed request says
 *   WordPress's message (as text) and keeps the typed values.
 * - Step 2: the texts of its origin, then each rule block in a read-only textarea with its label,
 *   and the Log In link when `loginUrl` is given.
 *
 * `page` is the router's page. The page host renders the heading (`heading.title`, else the page
 * title) as the top-level heading; an implementation renders none of its own. Messages,
 * instructions, labels, examples and notices go through kit/InlineMarkup; values, rules and URLs
 * as text.
 */
export default {
	id: 'core/network-setup',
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

/**
 * Contract of the delete confirmation of the network Users list
 * (`network/users.php?action=deleteuser`): a row's Delete (`id`) and the bulk Delete's (`ids`).
 *
 * `data` is the page's router data (wp_admin_get_network_users_delete()): the document `title`,
 * the classic `heading` (`{ title }`, "Delete Users", which the page host renders as the top-level
 * heading), the `intro`, the `users` (`[ { id, login, legend, sites, noSites } ]`: `legend` inline
 * markup; `sites` those confirm_delete_users() lists, `[ { id, name, url, hasContent, reassign: [
 * { id, label } ] } ]`, names and labels text; `noSites` for a user without any site), the
 * `texts` (`site`, "Site: %s", `noContent`, `noSites`, `delete`, `reassign`, `reassignUser`,
 * `selectUser`), the `outro`, the plugins' `formHtml` (null without it), the `button`'s label,
 * the `request` it sends (`{ method: 'DELETE', route }`, the route with `context=network`) and the
 * `bodyClasses`; or `{ refusal, title }` when the classic screen dies (`refusal`: `{ status,
 * heading, message, markup }`, the message as text and as inline markup).
 *
 * WordPress decides who is listed, on which sites, whether each has content there, whom it may go
 * to, the texts and where the confirmation leads; the implementation shows them, keeps the choices
 * (two required radios per site with content, and its select), sends the request with the body
 * classic's form posts (`users`, and `blogs[ site ][ user ]` `{ mode, reassign }` for each site
 * with content; nothing for a site without), in the route's query, and follows the answer. `page`
 * is the router's page.
 *
 * `saved` carries the answer of the request.
 */
export default {
	id: 'core/network-users-delete',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	emits: [ 'saved' ],
};

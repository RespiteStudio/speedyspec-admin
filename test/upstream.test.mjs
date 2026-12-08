import { test } from './helpers/node-test-shim.mjs';
import assert from 'node:assert/strict';
import { classify, resolveUpstream, rewriteLocation, filterRequestHeaders, filterResponseHeaders, changesOwnCapabilities, toRestRoute } from '../server/upstream.mjs';

test('top-level GET of a screen is the SPA', () => assert.equal(classify('GET', '/wp-admin/edit.php', 'document'), 'spa'));
test('iframe GET of a screen is proxied', () => assert.equal(classify('GET', '/wp-admin/edit.php', 'iframe'), 'proxy'));
test('POST to a screen is proxied', () => assert.equal(classify('POST', '/wp-admin/options.php', 'document'), 'proxy'));
test('options.php: a form post (every Settings API save) and a framed GET reach WordPress; only a top-level GET asks the router', () => {
	for ( const path of [ '/wp-admin/options.php', '/sites/2/wp-admin/options.php' ] ) {
		assert.equal(classify('POST', path, 'document'), 'proxy', 'POST ' + path);
		assert.equal(classify('POST', path, 'iframe', '1'), 'proxy', 'framed POST ' + path);
		assert.equal(classify('GET', path, 'iframe'), 'proxy', 'framed GET ' + path);
		assert.equal(classify('GET', path, 'document', '1'), 'proxy', 'GET from the frame ' + path);
		assert.equal(classify('GET', path, 'document'), 'spa', 'top-level GET ' + path);
	}
});
test('admin-ajax is always proxied', () => assert.equal(classify('GET', '/wp-admin/admin-ajax.php', 'empty'), 'proxy'));
test('admin-post, async-upload, load-scripts, load-styles are always proxied', () => {
	for ( const f of [ 'admin-post.php', 'async-upload.php', 'load-scripts.php', 'load-styles.php' ] ) {
		assert.equal(classify('GET', `/wp-admin/${f}`, 'document'), 'proxy', f);
	}
});
test('the installer, setup, upgrade and repair pages and the network action handler reach WordPress top-level, never the shell', () => {
	for ( const f of [ 'install.php', 'setup-config.php', 'upgrade.php?_wp_http_referer=%2Fwp-admin%2F', 'upgrade.php?step=1', 'maint/repair.php', 'network/edit.php?action=myplugin_flush&_wpnonce=abc' ] ) {
		const [ file, query = '' ] = f.split( '?' );
		for ( const prefix of [ '', '/sites/2' ] ) {
			assert.equal(classify('GET', `${prefix}/wp-admin/${file}`, 'document', undefined, query), 'proxy', `${prefix} ${f}`);
			assert.equal(classify('GET', `${prefix}/wp-admin/${file}`, undefined, undefined, query), 'proxy', `loopback ${prefix} ${f}`);
		}
	}
});
test('screens that share a name with a forwarded file in another directory are still the SPA', () => {
	for ( const p of [ '/wp-admin/network/upgrade.php', '/wp-admin/network/index.php', '/wp-admin/edit.php', '/wp-admin/network/sites.php', '/wp-admin/maint/other.php' ] ) {
		assert.equal(classify('GET', p, 'document'), 'spa', p);
	}
});
test('REST, content and includes are proxied', () => {
	for ( const p of [ '/wp-json/', '/wp-json/wp/v2/posts', '/wp-content/uploads/a.png', '/wp-includes/js/jquery/jquery.js' ] ) {
		assert.equal(classify('GET', p, 'document'), 'proxy', p);
	}
});
test('static WordPress admin assets are always proxied', () => {
	for ( const p of [ '/wp-admin/css/common.css', '/wp-admin/js/post.js', '/wp-admin/images/wordpress-logo.svg', '/wp-admin/some/file.txt' ] ) {
		assert.equal(classify('GET', p, 'document'), 'proxy', p);
	}
});
test('wp-login is proxied for every method', () => {
	assert.equal(classify('GET', '/wp-login.php', 'document'), 'proxy');
	assert.equal(classify('POST', '/wp-login.php', 'document'), 'proxy');
});
test('wp-cron and xmlrpc are not proxied and not the SPA', () => {
	for ( const p of [ '/wp-cron.php', '/xmlrpc.php' ] ) {
		assert.equal(classify('GET', p, 'document'), 'notfound', p);
		assert.equal(classify('POST', p, 'empty'), 'notfound', p);
	}
});
test('HEAD is treated like GET', () => {
	assert.equal(classify('HEAD', '/wp-admin/edit.php', 'document'), 'spa');
	assert.equal(classify('HEAD', '/wp-admin/edit.php', 'iframe'), 'proxy');
});
test('absent Sec-Fetch-Dest on a screen is a document, unless the frame header is set', () => {
	assert.equal(classify('GET', '/wp-admin/edit.php', undefined), 'spa');
	assert.equal(classify('GET', '/wp-admin/edit.php', '', '1'), 'proxy');
});
test('subsite screens follow the same rules', () => {
	assert.equal(classify('GET', '/sites/3/wp-admin/edit.php', 'document'), 'spa');
	assert.equal(classify('GET', '/sites/3/wp-admin/edit.php', 'iframe'), 'proxy');
	assert.equal(classify('GET', '/sites/3/wp-admin/admin-ajax.php', 'empty'), 'proxy');
	assert.equal(classify('GET', '/sites/3/wp-admin/css/common.css', 'style'), 'proxy');
});
test('everything else is the SPA', () => {
	assert.equal(classify('GET', '/', 'document'), 'spa');
	assert.equal(classify('GET', '/posts/12', 'document'), 'spa');
});
test('directory index of wp-admin is a screen', () => {
	assert.equal(classify('GET', '/wp-admin/', 'document'), 'spa');
	assert.equal(classify('GET', '/wp-admin/', 'iframe'), 'proxy');
});

test('subsite path resolves to that site', () => {
	const r = resolveUpstream('/sites/3/wp-admin/edit.php', new Map([[3, { home: 'http://wp/site3' }]]));
	assert.deepEqual(r, { origin: 'http://wp', path: '/site3/wp-admin/edit.php', host: 'wp' });
});
test('unknown subsite resolves to null', () => {
	assert.equal(resolveUpstream('/sites/9/wp-admin/edit.php', new Map()), null);
});
test('non-site path resolves against the base upstream', () => {
	assert.deepEqual(resolveUpstream('/wp-json/', new Map(), 'http://wordpress-develop'), { origin: 'http://wordpress-develop', path: '/wp-json/', host: 'wordpress-develop' });
	assert.deepEqual(resolveUpstream('/wp-json/', new Map(), 'http://wp:8080', 'localhost:8889'), { origin: 'http://wp:8080', path: '/wp-json/', host: 'localhost:8889' });
});

test('rewriteLocation rewrites only upstream and public origins', () => {
	const o = { origins: [ 'http://wordpress-develop', 'http://localhost:8889' ], adminOrigin: 'http://localhost:8890' };
	assert.equal(rewriteLocation('http://wordpress-develop/wp-login.php?x=1', o), 'http://localhost:8890/wp-login.php?x=1');
	assert.equal(rewriteLocation('http://localhost:8889/wp-admin/', o), 'http://localhost:8890/wp-admin/');
	assert.equal(rewriteLocation('https://example.com/a', o), 'https://example.com/a');
	assert.equal(rewriteLocation('/relative', o), '/relative');
	assert.equal(rewriteLocation('http://localhost:88890/x', o), 'http://localhost:88890/x');
});

test('filterRequestHeaders drops hop-by-hop and spoofable headers', () => {
	const out = filterRequestHeaders({
		connection: 'keep-alive, x-custom', 'x-custom': '1', 'keep-alive': 'timeout=5', te: 'trailers', upgrade: 'h2c',
		'proxy-authorization': 'x', 'x-wp-detached-admin': '0', 'x-forwarded-host': 'evil', 'x-forwarded-for': '6.6.6.6',
		cookie: 'a=b', origin: 'http://localhost:8890', 'sec-fetch-site': 'same-origin', 'x-wp-nonce': 'n',
	});
	assert.deepEqual(Object.keys(out).sort(), [ 'cookie', 'origin', 'sec-fetch-site', 'x-wp-nonce' ]);
});

test('site-prefixed REST, content, includes and login are classified like the unprefixed forms', () => {
	for ( const p of [ '/wp-json/wp/v2/posts', '/wp-content/a.png', '/wp-includes/x.js', '/wp-login.php' ] ) {
		assert.equal(classify('GET', '/sites/3' + p, 'document'), classify('GET', p, 'document'), p);
		assert.equal(classify('GET', '/sites/3' + p, 'document'), 'proxy', p);
	}
	assert.equal(classify('GET', '/sites/3/wp-cron.php', 'document'), 'notfound');
	assert.equal(classify('GET', '/sites/3/xmlrpc.php', 'document'), 'notfound');
});
test('screen detection ignores case', () => assert.equal(classify('GET', '/wp-admin/EDIT.PHP', 'document'), 'spa'));

test('subsite Location keeps the /sites/{id} prefix (subdirectory and subdomain homes)', () => {
	const base = { origins: [ 'http://localhost:8889' ], adminOrigin: 'http://admin' };
	const dir = { ...base, site: { id: 3, home: 'http://localhost:8889/site3/' } };
	assert.equal(rewriteLocation('http://localhost:8889/site3/wp-admin/options-general.php?a=1', dir), 'http://admin/sites/3/wp-admin/options-general.php?a=1');
	assert.equal(rewriteLocation('http://localhost:8889/site3', dir), 'http://admin/sites/3');
	// Look-alike prefix: not under the home, so only the origin is rewritten.
	assert.equal(rewriteLocation('http://localhost:8889/site30/wp-admin/', dir), 'http://admin/site30/wp-admin/');
	const sub = { ...base, site: { id: 4, home: 'http://sub.localhost:8889' } };
	assert.equal(rewriteLocation('http://sub.localhost:8889/wp-admin/index.php', sub), 'http://admin/sites/4/wp-admin/index.php');
	assert.equal(rewriteLocation('http://sub.localhost:88890/x', sub), 'http://sub.localhost:88890/x');
});

test('filterResponseHeaders drops hop-by-hop headers and those named in Connection, keeps Set-Cookie', () => {
	const out = filterResponseHeaders({ connection: 'x-drop', 'x-drop': '1', 'keep-alive': 'timeout=5', 'transfer-encoding': 'chunked', 'set-cookie': [ 'a=1', 'b=2' ], location: '/x', 'content-type': 'text/plain' });
	assert.deepEqual(out, { 'set-cookie': [ 'a=1', 'b=2' ], location: '/x', 'content-type': 'text/plain' });
});

test('X-WP-Admin-Frame is stripped from forwarded headers', () => {
	assert.deepEqual(filterRequestHeaders({ 'x-wp-admin-frame': '1', cookie: 'a=b' }), { cookie: 'a=b' });
});

test('trailing path information after a PHP file keeps it a screen', () => {
	for ( const p of [ '/wp-admin/edit.php/extra.css', '/wp-admin/edit.php;x.css', '/wp-admin/edit.php?x.css', '/wp-admin/edit.php#x.css', '/wp-admin/edit.php%3Fx.css', '/sites/3/wp-admin/edit.php/x.css' ].map( decodeURIComponent ) ) {
		assert.equal(classify('GET', p, 'document'), 'spa', p);
		assert.equal(classify('GET', p, 'iframe'), 'proxy', p);
	}
	assert.equal(classify('GET', '/wp-admin/admin-ajax.php/x', 'document'), 'proxy');
	assert.equal(classify('GET', '/wp-admin/readme.txt', 'document'), 'proxy');
});

import { isSignOut } from '../server/upstream.mjs';

test( 'isSignOut recognises every way WordPress would route a sign-out', () => {
	const yes = [
		[ 'DELETE', '/wp-json/wp-admin/v1/session', '' ],
		[ 'DELETE', '/wp-json/wp-admin/v1/session/', '' ],
		[ 'DELETE', '/wp-json/WP-Admin/V1/SESSION', '?x=1' ],
		[ 'DELETE', '/sites/3/wp-json/wp-admin/v1/session', '' ],
		[ 'DELETE', '/wp-json/', '?rest_route=/wp-admin/v1/session' ],
		[ 'DELETE', '/sites/2/wp-json', '?rest_route=%2Fwp-admin%2Fv1%2Fsession%2F' ],
		[ 'POST', '/wp-json/wp-admin/v1/session', '?_method=DELETE' ],
		[ 'POST', '/wp-json/wp-admin/v1/session', '?_method=delete' ],
		[ 'POST', '/wp-json/wp-admin/v1/session', '', { 'x-http-method-override': 'DELETE' } ],
		[ 'GET', '/wp-login.php', '?action=logout&_wpnonce=abc' ],
		[ 'GET', '/sites/3/wp-login.php', '?action=logout' ],
	];
	for ( const [ method, pathname, search, headers = {} ] of yes ) {
		assert.equal( isSignOut( method, pathname, search, headers ), true, `${ method } ${ pathname }${ search }` );
	}
	const no = [
		[ 'GET', '/wp-json/wp-admin/v1/session', '' ],
		[ 'POST', '/wp-json/wp-admin/v1/session', '' ],
		[ 'DELETE', '/wp-json/wp-admin/v1/sessions', '' ],
		[ 'DELETE', '/wp-json/wp/v2/posts/1', '' ],
		[ 'DELETE', '/wp-json/x/wp-admin/v1/session', '' ],
		[ 'GET', '/wp-login.php', '?action=login' ],
		[ 'GET', '/wp-login.php', '' ],
	];
	for ( const [ method, pathname, search, headers = {} ] of no ) {
		assert.equal( isSignOut( method, pathname, search, headers ), false, `${ method } ${ pathname }${ search }` );
	}
} );

test( 'changesOwnCapabilities: writes to the users route and the user screens, nothing else', () => {
	for ( const [ method, path, search = '', headers = {} ] of [
		[ 'POST', '/wp-json/wp/v2/users/5' ], [ 'PUT', '/wp-json/wp/v2/users/me' ], [ 'DELETE', '/wp-json/WP/V2/Users/7' ], [ 'PATCH', '/wp-json/wp/v2/users' ],
		[ 'POST', '/sites/3/wp-json/wp/v2/users/2' ], [ 'POST', '/wp-json/', '?rest_route=/wp/v2/users/2' ], [ 'POST', '/index.php', '?rest_route=%2Fwp%2Fv2%2Fusers' ],
		[ 'GET', '/wp-json/wp/v2/users/5', '?_method=POST' ], [ 'GET', '/wp-json/wp/v2/users/5', '', { 'x-http-method-override': 'PUT' } ],
		[ 'POST', '/wp-admin/user-edit.php' ], [ 'POST', '/wp-admin/users.php' ], [ 'POST', '/wp-admin/profile.php' ], [ 'POST', '/wp-admin/network/users.php' ],
		[ 'POST', '/wp-admin/user/profile.php' ], [ 'POST', '/sites/2/wp-admin/Profile.PHP' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search, headers ), true, `${ method } ${ path }${ search }` );
	}
	for ( const [ method, path, search = '' ] of [
		[ 'GET', '/wp-json/wp/v2/users/5' ], [ 'HEAD', '/wp-json/wp/v2/users' ], [ 'GET', '/wp-admin/profile.php' ], [ 'POST', '/wp-json/wp/v2/posts/1' ],
		[ 'POST', '/wp-json/wp/v2/usersx' ], [ 'POST', '/wp-admin/user-new.php' ], [ 'POST', '/wp-admin/admin-ajax.php' ], [ 'DELETE', '/wp-json/wp-admin/v1/session' ],
		[ 'GET', '/wp-json/', '?rest_route=/wp/v2/users/2' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search ), false, `${ method } ${ path }${ search }` );
	}
} );

test( 'plugin writes change own capabilities: activating, deactivating, updating or deleting a plugin can add or remove capabilities', () => {
	for ( const [ method, path, search = '', headers = {} ] of [
		// The native plugin writes (wp-admin/v1/plugins and every path under it).
		[ 'POST', '/wp-json/wp-admin/v1/plugins' ], [ 'POST', '/wp-json/wp-admin/v1/plugins/activate' ], [ 'POST', '/wp-json/wp-admin/v1/plugins/deactivate' ],
		[ 'POST', '/wp-json/wp-admin/v1/plugins/bulk' ], [ 'DELETE', '/wp-json/wp-admin/v1/plugins/recent' ], [ 'POST', '/wp-json/WP-Admin/V1/Plugins/Install' ],
		[ 'POST', '/wp-json/wp-admin/v1/plugins/upload/12' ], [ 'POST', '/sites/3/wp-json/wp-admin/v1/plugins/update' ],
		[ 'POST', '/wp-json/', '?rest_route=/wp-admin/v1/plugins/delete' ], [ 'POST', '/index.php', '?rest_route=%2Fwp-admin%2Fv1%2Fplugins%2Fresume' ],
		[ 'GET', '/wp-json/wp-admin/v1/plugins/activate', '?_method=POST' ], [ 'GET', '/wp-json/wp-admin/v1/plugins/auto-updates', '', { 'x-http-method-override': 'POST' } ],
		// Core's wp/v2/plugins writes.
		[ 'POST', '/wp-json/wp/v2/plugins' ], [ 'PUT', '/wp-json/wp/v2/plugins/hello-dolly/hello' ], [ 'DELETE', '/wp-json/WP/V2/Plugins/hello-dolly/hello' ],
		[ 'POST', '/sites/2/wp-json/wp/v2/plugins/akismet/akismet' ], [ 'POST', '/wp-json/', '?rest_route=/wp/v2/plugins/akismet/akismet' ],
		[ 'GET', '/wp-json/wp/v2/plugins/akismet/akismet', '?_method=DELETE' ],
		// Classic plugins.php: a GET with an action (classic activates with a GET), or any POST.
		[ 'GET', '/wp-admin/plugins.php', '?action=activate&plugin=hello.php&_wpnonce=n' ], [ 'GET', '/wp-admin/plugins.php', '?action=-1&action2=deactivate-selected' ],
		[ 'GET', '/wp-admin/network/plugins.php', '?action=deactivate&plugin=hello.php' ], [ 'GET', '/sites/2/wp-admin/Plugins.PHP', '?action=activate' ],
		[ 'HEAD', '/wp-admin/plugins.php', '?action=resume' ], [ 'POST', '/wp-admin/plugins.php' ], [ 'POST', '/wp-admin/network/plugins.php', '?plugin_status=all' ],
		// Classic update.php with any action.
		[ 'GET', '/wp-admin/update.php', '?action=upgrade-plugin&plugin=hello.php' ], [ 'GET', '/wp-admin/network/update.php', '?action=install-plugin&plugin=x' ],
		[ 'POST', '/wp-admin/update.php', '?action=upload-plugin' ], [ 'GET', '/sites/2/wp-admin/update.php', '?action=activate-plugin' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search, headers ), true, `${ method } ${ path }${ search }` );
	}
	for ( const [ method, path, search = '' ] of [
		[ 'GET', '/wp-admin/plugins.php' ], [ 'GET', '/wp-admin/plugins.php', '?plugin_status=active' ], [ 'GET', '/wp-admin/plugins.php', '?action=&action2=' ],
		[ 'GET', '/wp-admin/plugins.php', '?s=action' ], [ 'GET', '/wp-json/wp-admin/v1/plugins/information', '?slug=hello-dolly' ], [ 'GET', '/wp-json/wp-admin/v1/plugins' ],
		[ 'GET', '/wp-json/', '?rest_route=/wp-admin/v1/plugins/information' ], [ 'GET', '/wp-json/wp/v2/plugins' ], [ 'GET', '/wp-admin/update.php' ],
		[ 'POST', '/wp-json/wp-admin/v1/pluginsx' ], [ 'POST', '/wp-json/wp-admin/v1/plugin-install' ], [ 'POST', '/wp-json/wp/v2/plugins-x' ],
		[ 'GET', '/wp-admin/plugin-install.php', '?tab=plugin-information&plugin=x' ], [ 'GET', '/wp-admin/my-plugins.php', '?action=activate' ],
		[ 'POST', '/wp-admin/admin-ajax.php', '?action=update-plugin' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search ), false, `${ method } ${ path }${ search }` );
	}
} );

test( 'network writes change own capabilities: a site\'s users, status or deletion can change one\'s own capabilities there', () => {
	const screens = [
		'/wp-admin/network/sites.php', '/wp-admin/network/site-new.php', '/wp-admin/network/site-info.php', '/wp-admin/network/site-users.php',
		'/wp-admin/network/site-settings.php', '/wp-admin/network/site-themes.php', '/wp-admin/network/users.php', '/wp-admin/network/user-new.php',
		'/wp-admin/network/settings.php', '/wp-admin/ms-delete-site.php', '/sites/2/wp-admin/ms-delete-site.php', '/wp-admin/Network/Site-Users.PHP',
	];
	for ( const path of screens ) {
		assert.equal( changesOwnCapabilities( 'POST', path, '?id=2' ), true, `POST ${ path }` );
		assert.equal( changesOwnCapabilities( 'GET', path, '?id=2' ), false, `GET ${ path }` );
	}
	for ( const [ method, path, search = '', headers = {} ] of [
		// The native network writes (wp-admin/v1/network and every route under it), by path or rest_route.
		[ 'POST', '/wp-json/wp-admin/v1/network/sites/2/users/bulk' ], [ 'POST', '/wp-json/', '?rest_route=/wp-admin/v1/network/sites/2/users/bulk' ],
		[ 'POST', '/wp-json/wp-admin/v1/network/sites', '?context=network' ], [ 'DELETE', '/wp-json/WP-Admin/V1/Network/Sites' ],
		[ 'POST', '/sites/3/wp-json/wp-admin/v1/network/sites/2/status', '?context=network' ],
		[ 'POST', '/index.php', '?rest_route=%2Fwp-admin%2Fv1%2Fnetwork%2Fsites%2F2%2Fstatus' ], [ 'GET', '/wp-json/wp-admin/v1/network/sites/2', '?_method=POST' ],
		[ 'GET', '/wp-json/wp-admin/v1/network/sites/2/options', '', { 'x-http-method-override': 'POST' } ],
		// Classic network/edit.php, whatever the method (it dispatches network_admin_edit_{$action}).
		[ 'GET', '/wp-admin/network/edit.php', '?action=siteoptions' ], [ 'POST', '/wp-admin/network/edit.php' ], [ 'GET', '/wp-admin/network/edit.php' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search, headers ), true, `${ method } ${ path }${ search }` );
	}
	for ( const [ method, path, search = '' ] of [
		[ 'GET', '/wp-json/wp-admin/v1/network/sites' ], [ 'GET', '/wp-json/', '?rest_route=/wp-admin/v1/network/sites/2/users/bulk' ],
		[ 'POST', '/wp-json/wp-admin/v1/networkx' ], [ 'POST', '/wp-json/wp-admin/v1/sites' ], [ 'POST', '/wp-admin/sites.php' ],
		[ 'POST', '/wp-admin/edit.php' ], [ 'POST', '/wp-admin/network/index.php' ], [ 'POST', '/wp-admin/my-sites.php' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search ), false, `${ method } ${ path }${ search }` );
	}
} );

test( 'GET writes of the classic network screens change own capabilities: Site Users\' Remove link and Delete Site\'s link; the router read of the link is left to the TTL', () => {
	for ( const [ method, path, search = '' ] of [
		// Classic site-users.php with an action: its Remove link removes a user with a GET.
		[ 'GET', '/wp-admin/network/site-users.php', '?action=remove&id=2&user=3&_wpnonce=n' ], [ 'GET', '/wp-admin/Network/Site-Users.PHP', '?id=2&action=x' ],
		[ 'HEAD', '/sites/3/wp-admin/network/site-users.php', '?action=remove&user=3' ],
		// Delete Site's mailed link, classic (the subsite's screen, as the frame loads it).
		[ 'GET', '/sites/2/wp-admin/ms-delete-site.php', '?h=abc' ], [ 'GET', '/wp-admin/MS-Delete-Site.php', '?h=abc' ],
		[ 'HEAD', '/sites/2/wp-admin/ms-delete-site.php', '?x=1&h=abc' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search ), true, `${ method } ${ path }${ search }` );
	}
	for ( const [ method, path, search = '' ] of [
		[ 'GET', '/wp-admin/network/site-users.php', '?id=2' ], [ 'GET', '/wp-admin/network/site-users.php', '?id=2&action=' ], [ 'GET', '/wp-admin/network/site-users.php', '?s=action' ],
		[ 'GET', '/sites/2/wp-admin/ms-delete-site.php' ], [ 'GET', '/sites/2/wp-admin/ms-delete-site.php', '?h=' ], [ 'GET', '/sites/2/wp-admin/site-users.php', '?action=remove' ],
		// The native page's router read of the link: forgetting would refuse the goodbye page's own
		// component to the user the deletion removed (see changesOwnCapabilities()).
		[ 'GET', '/sites/2/wp-json/wp-admin/v1/router', '?path=ms-delete-site.php%3Fh%3Dabc' ],
		[ 'GET', '/sites/2/wp-json/', '?rest_route=/wp-admin/v1/router&path=ms-delete-site.php%3Fh%3Dabc' ],
		[ 'GET', '/sites/2/wp-json/wp-admin/v1/router', '?path=network%2Fsite-users.php%3Faction%3Dremove%26id%3D2&context=network' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search ), false, `${ method } ${ path }${ search }` );
	}
} );

test( 'a scrape loopback goes to WordPress:wp_edit_theme_plugin_file()\'s GET of a screen with both scrape parameters, whatever Sec-Fetch-Dest says', () => {
	for ( const [ method, path, search, dest ] of [
		[ 'GET', '/wp-admin/theme-editor.php', '?wp_scrape_key=k&wp_scrape_nonce=n', undefined ],
		[ 'GET', '/wp-admin/plugin-editor.php', '?wp_scrape_nonce=n&wp_scrape_key=k&file=a.php', 'document' ],
		[ 'HEAD', '/wp-admin/theme-editor.php', '?wp_scrape_key=k&wp_scrape_nonce=n', 'document' ],
		[ 'GET', '/sites/2/wp-admin/theme-editor.php', '?wp_scrape_key=k&wp_scrape_nonce=n', 'document' ],
		[ 'GET', '/wp-admin/network/plugin-editor.php', '?wp_scrape_key=k&wp_scrape_nonce=n', 'document' ],
	] ) {
		assert.equal( classify( method, path, dest, undefined, search ), 'proxy', `${ method } ${ path }${ search }` );
	}
	for ( const [ method, path, search ] of [
		[ 'GET', '/wp-admin/theme-editor.php', '?wp_scrape_key=k' ],
		[ 'GET', '/wp-admin/theme-editor.php', '?wp_scrape_nonce=n' ],
		[ 'GET', '/wp-admin/theme-editor.php', '?wp_scrape_key=&wp_scrape_nonce=n' ],
		[ 'GET', '/wp-admin/theme-editor.php', '' ],
		[ 'GET', '/wp-admin/', '?wp_scrape_key=k&wp_scrape_nonce=n' ],
		// Only the two editors are the loopback's targets: any other screen stays the native shell.
		[ 'GET', '/wp-admin/index.php', '?wp_scrape_key=k&wp_scrape_nonce=n' ],
		[ 'GET', '/wp-admin/plugins.php', '?wp_scrape_key=k&wp_scrape_nonce=n' ],
		[ 'GET', '/wp-admin/my-theme-editor.php', '?wp_scrape_key=k&wp_scrape_nonce=n' ],
		[ 'GET', '/wp-admin/user/theme-editor.php', '?wp_scrape_key=k&wp_scrape_nonce=n' ],
	] ) {
		assert.equal( classify( method, path, 'document', undefined, search ), 'spa', `${ method } ${ path }${ search }` );
	}
	// A POST is proxied as every screen write is; without the query, nothing changes.
	assert.equal( classify( 'POST', '/wp-admin/theme-editor.php', 'document', undefined, '?wp_scrape_key=k&wp_scrape_nonce=n' ), 'proxy' );
	assert.equal( classify( 'GET', '/wp-admin/theme-editor.php', 'document' ), 'spa' );
} );

test( 'theme and file-editor writes change own capabilities: switching to, updating or deleting a theme, or saving an active file, can add or remove capabilities', () => {
	for ( const [ method, path, search = '', headers = {} ] of [
		// The native theme writes (wp-admin/v1/themes and every path under it) and the file save.
		[ 'POST', '/wp-json/wp-admin/v1/themes' ], [ 'POST', '/wp-json/wp-admin/v1/themes/activate' ], [ 'POST', '/wp-json/wp-admin/v1/themes/resume' ],
		[ 'POST', '/wp-json/wp-admin/v1/themes/update' ], [ 'POST', '/wp-json/WP-Admin/V1/Themes/Delete' ], [ 'POST', '/wp-json/wp-admin/v1/themes/install' ],
		[ 'DELETE', '/wp-json/wp-admin/v1/themes/upload/12' ], [ 'POST', '/sites/3/wp-json/wp-admin/v1/themes/auto-updates' ],
		[ 'POST', '/wp-json/', '?rest_route=/wp-admin/v1/themes/activate' ], [ 'GET', '/wp-json/wp-admin/v1/themes/activate', '?_method=POST' ],
		[ 'POST', '/wp-json/wp-admin/v1/file-editor/save' ], [ 'POST', '/sites/2/wp-json/wp-admin/v1/file-editor/save' ],
		[ 'POST', '/index.php', '?rest_route=%2Fwp-admin%2Fv1%2Ffile-editor%2Fsave' ], [ 'GET', '/wp-json/wp-admin/v1/file-editor/save', '', { 'x-http-method-override': 'POST' } ],
		// Classic themes.php: a GET with an action, or any POST.
		[ 'GET', '/wp-admin/themes.php', '?action=activate&stylesheet=twentyten&_wpnonce=n' ], [ 'GET', '/wp-admin/network/themes.php', '?action=enable&theme=x' ],
		[ 'GET', '/sites/2/wp-admin/Themes.PHP', '?action=delete' ], [ 'POST', '/wp-admin/themes.php' ],
		// Any POST to the classic file editors.
		[ 'POST', '/wp-admin/theme-editor.php' ], [ 'POST', '/wp-admin/plugin-editor.php', '?file=a.php' ], [ 'POST', '/wp-admin/network/theme-editor.php' ],
		[ 'POST', '/sites/2/wp-admin/plugin-editor.php' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search, headers ), true, `${ method } ${ path }${ search }` );
	}
	for ( const [ method, path, search = '' ] of [
		[ 'GET', '/wp-admin/themes.php' ], [ 'GET', '/wp-admin/themes.php', '?theme=x' ], [ 'GET', '/wp-admin/themes.php', '?action=' ],
		[ 'GET', '/wp-json/wp-admin/v1/themes/directory' ], [ 'GET', '/wp-json/', '?rest_route=/wp-admin/v1/themes/directory' ],
		[ 'GET', '/wp-admin/theme-editor.php', '?file=x' ], [ 'GET', '/wp-admin/plugin-editor.php', '?file=x&action=edit' ],
		[ 'POST', '/wp-json/wp-admin/v1/file-editor/warning' ], [ 'POST', '/wp-json/wp-admin/v1/themesx' ], [ 'POST', '/wp-json/wp-admin/v1/file-editor/save-x' ],
		[ 'POST', '/wp-json/wp-admin/v1/theme-install' ], [ 'GET', '/wp-admin/theme-install.php', '?theme=x' ],
		[ 'POST', '/wp-admin/admin-ajax.php', '?action=edit-theme-plugin-file' ], [ 'POST', '/wp-admin/customize.php' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search ), false, `${ method } ${ path }${ search }` );
	}
} );

test( 'changesOwnCapabilities: the Updates writes', () => {
	for ( const [ method, path, search = '', headers = {} ] of [
		// The native Updates writes (wp-admin/v1/updates and every path under it): a core or translation update can change what code runs.
		[ 'POST', '/wp-json/wp-admin/v1/updates' ], [ 'POST', '/wp-json/wp-admin/v1/updates/core' ], [ 'POST', '/wp-json/wp-admin/v1/updates/core/dismissal' ],
		[ 'POST', '/wp-json/wp-admin/v1/updates/core/auto-updates' ], [ 'POST', '/wp-json/WP-Admin/V1/Updates/Translations' ],
		[ 'POST', '/sites/2/wp-json/wp-admin/v1/updates/core' ], [ 'POST', '/wp-json/', '?rest_route=/wp-admin/v1/updates/core' ],
		[ 'POST', '/index.php', '?rest_route=%2Fwp-admin%2Fv1%2Fupdates%2Ftranslations' ], [ 'GET', '/wp-json/wp-admin/v1/updates/core', '?_method=POST' ],
		[ 'GET', '/wp-json/wp-admin/v1/updates/translations', '', { 'x-http-method-override': 'POST' } ],
		// Classic update-core.php: a GET or POST with an action, or any POST.
		[ 'POST', '/wp-admin/update-core.php', '?action=do-core-upgrade' ], [ 'GET', '/wp-admin/update-core.php', '?action=do-core-upgrade' ],
		[ 'GET', '/wp-admin/network/update-core.php', '?action=core-major-auto-updates-settings&value=enable' ],
		[ 'GET', '/sites/2/wp-admin/Update-Core.PHP', '?action=do-translation-upgrade' ], [ 'POST', '/wp-admin/update-core.php' ],
		[ 'POST', '/wp-admin/network/update-core.php' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search, headers ), true, `${ method } ${ path }${ search }` );
	}
	for ( const [ method, path, search = '' ] of [
		[ 'GET', '/wp-admin/update-core.php' ], [ 'GET', '/wp-admin/update-core.php', '?force-check=1' ], [ 'GET', '/wp-admin/update-core.php', '?action=' ],
		[ 'GET', '/wp-admin/network/update-core.php' ],
		[ 'GET', '/wp-json/wp-admin/v1/router', '?path=update-core.php' ], [ 'GET', '/wp-json/', '?rest_route=/wp-admin/v1/router&path=update-core.php' ],
		[ 'GET', '/wp-json/wp-admin/v1/updates/core' ], [ 'POST', '/wp-json/wp-admin/v1/updatesx' ], [ 'POST', '/wp-json/wp-admin/v1/update-core' ],
		[ 'POST', '/wp-admin/my-update-core.php' ],
	] ) {
		assert.equal( changesOwnCapabilities( method, path, search ), false, `${ method } ${ path }${ search }` );
	}
} );

test( 'toRestRoute: a /wp-json path reaches WordPress as ?rest_route=, which works with plain permalinks too', () => {
	for ( const [ given, expected ] of [
		[ '/wp-json/', '/index.php?rest_route=%2F' ],
		[ '/wp-json', '/index.php?rest_route=%2F' ],
		[ '/wp-json/wp-admin/v1/session', '/index.php?rest_route=%2Fwp-admin%2Fv1%2Fsession' ],
		[ '/wp-json/x?y=1', '/index.php?rest_route=%2Fx&y=1' ],
		[ '/wp-json/wp/v2/posts?per_page=2&_fields=id,title', '/index.php?rest_route=%2Fwp%2Fv2%2Fposts&per_page=2&_fields=id,title' ],
		[ '/site3/wp-json/wp/v2/x', '/site3/index.php?rest_route=%2Fwp%2Fv2%2Fx' ],
		[ '/WP-JSON/x', '/index.php?rest_route=%2Fx' ],
		[ '/wp-json/wp/v2/users/me%2Fx', '/index.php?rest_route=%2Fwp%2Fv2%2Fusers%2Fme%2Fx' ],
	] ) {
		assert.equal( toRestRoute( given ), expected, given );
	}
} );

test( 'toRestRoute: anything else is left alone, including a request that already names its rest_route', () => {
	for ( const given of [
		'/wp-admin/edit.php', '/wp-login.php?action=logout', '/wp-content/x.css', '/wp-jsonx/y', '/a/wp-json-b',
		'/?rest_route=/wp/v2/x', '/wp-json/a?rest_route=/b', '/index.php?rest_route=%2Fwp%2Fv2%2Fx',
	] ) {
		assert.equal( toRestRoute( given ), given, given );
	}
} );

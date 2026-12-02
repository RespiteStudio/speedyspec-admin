// What wp_admin_get_network_setup() answers (wp-includes/admin/network-setup-page.php), and the
// answers of `POST wp-admin/v1/network/setup`, built for Network Setup's component tests; and the
// page mounted the way the router mounts it. A test passes what differs. Not a test file.
import { h, shallowRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const INSTALL_ROUTE = 'wp-admin/v1/network/setup';

export const STEP1_TEXTS = {
	errorLabel: 'Error:',
	notCreated: 'The network could not be created.',
	welcome: 'Welcome to the Network installation process!',
	fill: 'Fill in the information below and you&#8217;ll be on your way to creating a network of WordPress sites. Configuration files will be created in the next step.',
	addressesHeading: 'Addresses of Sites in your Network',
	addressesChoose: 'Please choose whether you would like sites in your WordPress network to use sub-domains or sub-directories.',
	cannotChange: 'You cannot change this later.',
	wildcard: 'You will need a wildcard DNS record if you are going to use the virtual host (sub-domain) functionality.',
	subdomains: 'Sub-domains',
	subdirectories: 'Sub-directories',
	serverAddress: 'Server Address',
	networkDetails: 'Network Details',
	networkTitle: 'Network Title',
	networkTitleDescription: 'What would you like to call your network?',
	adminEmail: 'Network Admin Email',
	adminEmailDescription: 'Your email address.',
	install: 'Install',
};

export const STEP2_TEXTS = {
	reference: 'The original configuration steps are shown here for reference.',
	existingWarning: '<strong>Warning:</strong> An existing WordPress network was detected.',
	existingNote: 'Please complete the configuration steps. To create a new network, you will need to empty or remove the network database tables.',
	enablingHeading: 'Enabling the Network',
	enablingIntro: 'Complete the following steps to enable the features for creating a network of sites.',
	keysAdd: 'To make your installation more secure, you should also add:',
	keysLabel: 'Network configuration authentication keys',
	subdirectoryWarning: 'Warning: Subdirectory networks may not be fully compatible with custom wp-content directories.',
	loginNote: 'Once you complete these steps, your network is enabled and configured. You will have to log in again.',
	logIn: 'Log In',
};

/** Step 1's state with the form shown and the address choice offered. */
export const step1State = ( over = {} ) => ( {
	blocked: null,
	blockedNotice: null,
	blockedNote: null,
	errors: [],
	hostname: 'example.org',
	addresses: {
		mode: 'choice',
		examples: {
			subdomain: 'like <code>site1.example.org</code> and <code>site2.example.org</code>',
			subdirectory: 'like <code>example.org/site1</code> and <code>example.org/site2</code>',
		},
		fixed: null,
	},
	www: null,
	serverAddress: 'The internet address of your network will be <code>example.org</code>.',
	apache: null,
	subdirectoryWarning: null,
	defaults: { sitename: 'Detached Sites', email: 'owner@example.org', subdomain_install: true },
	...over,
} );

/** A blocked step 1's state: `plugins` or `constant`. */
export function blockedState( blocked ) {
	const empty = { errors: null, hostname: null, addresses: null, www: null, serverAddress: null, apache: null, subdirectoryWarning: null, defaults: null };
	if ( 'plugins' === blocked ) {
		return {
			blocked,
			blockedNotice: { type: 'warning', message: '<strong>Warning:</strong> Please <a href="http://example.org/wp-admin/plugins.php?plugin_status=active">deactivate your plugins</a> before enabling the Network feature.' },
			blockedNote: 'Once the network is created, you may reactivate your plugins.',
			...empty,
		};
	}
	return {
		blocked,
		blockedNotice: { type: 'error', message: '<strong>Error:</strong> The constant <code>DO_NOT_UPGRADE_GLOBAL_TABLES</code> cannot be defined when creating a network.' },
		blockedNote: null,
		...empty,
	};
}

export const WPCONFIG_RULES = "define( 'MULTISITE', true );\ndefine( 'SUBDOMAIN_INSTALL', false );\ndefine( 'DOMAIN_CURRENT_SITE', 'example.org' );\ndefine( 'PATH_CURRENT_SITE', '/' );\ndefine( 'SITE_ID_CURRENT_SITE', 1 );\ndefine( 'BLOG_ID_CURRENT_SITE', 1 );\n";
export const HTACCESS_RULES = 'RewriteEngine On\nRewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]\nRewriteBase /\nRewriteRule ^index\\.php$ - [L]\n\n# add a trailing slash to /wp-admin\nRewriteRule ^([_0-9a-zA-Z-]+/)?wp-admin$ $1wp-admin/ [R=301,L]\n';

/** Step 2's state: `origin` `posted`, Apache. */
export const step2State = ( over = {} ) => ( {
	error: null,
	origin: 'posted',
	subdomainInstall: false,
	caution: '<strong>Caution:</strong> You should back up your existing <code>wp-config.php</code> and <code>.htaccess</code> files.',
	wpconfig: {
		path: '/var/www/',
		instruction: 'Add the following to your <code>wp-config.php</code> file in <code>/var/www/</code> <strong>above</strong> the line reading <code>/* That&#8217;s all, stop editing! Happy publishing. */</code>:',
		label: 'Network configuration rules for <code>wp-config.php</code>',
		rules: WPCONFIG_RULES,
	},
	keysMissing: null,
	server: 'apache',
	serverInstruction: 'Add the following to your <code>.htaccess</code> file in <code>/var/www/</code>, <strong>replacing</strong> other WordPress rules:',
	serverLabel: 'Network configuration rules for <code>.htaccess</code>',
	serverRules: HTACCESS_RULES,
	serverRulesId: 'network-htaccess-rules',
	subdirectoryWarning: false,
	homePath: '/var/www/',
	loginUrl: 'http://example.org/wp-login.php',
	...over,
} );

/** Network Setup's step 1, as a single site's administrator sees it. */
export const setupData = ( over = {} ) => ( {
	context: 'site',
	refusal: null,
	title: 'Create a Network of WordPress Sites',
	heading: { title: 'Create a Network of WordPress Sites' },
	bodyClasses: [ 'network-php' ],
	step: 1,
	state: step1State(),
	installRoute: 'network/setup',
	texts: STEP1_TEXTS,
	...over,
} );

/** Step 2: the answer of a successful install (`posted`), or the page with `origin` and `context` given. */
export const step2Data = ( over = {}, state = {} ) => ( {
	context: 'site',
	refusal: null,
	title: 'Create a Network of WordPress Sites',
	heading: { title: 'Create a Network of WordPress Sites' },
	bodyClasses: [ 'network-php' ],
	step: 2,
	state: step2State( state ),
	installRoute: null,
	texts: STEP2_TEXTS,
	...over,
} );

/** The network admin's Network Setup: step 2 for reference. */
export const referenceData = ( state = {} ) => step2Data(
	{ context: 'network', title: 'Network Setup', heading: { title: 'Network Setup' }, bodyClasses: [ 'setup-php' ] },
	{ origin: 'reference', caution: null, loginUrl: null, ...state }
);

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = {} ) => Object.assign( new Error( message ), { status, code, data: { status, ...data } } );

export const loadContracts = () => fillContracts( [ 'network-setup' ] );

/** A host that records what the page gives it: notices and titles. */
export function host() {
	const record = { notices: [], titles: [], spoken: [] };
	record.provide = {
		notices: { add: ( notice ) => {
			record.notices.push( notice );
			return 'n' + record.notices.length;
		} },
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		speak: ( message ) => record.spoken.push( message ),
	};
	return record;
}

/** Mounts Network Setup (`core/network-setup`) with `data`. */
export async function mountSetup( data = setupData(), record = host() ) {
	const shown = shallowRef( data );
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/network-setup', data: shown.value, page: { path: 'network.php', title: 'Network Setup' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

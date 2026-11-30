import { __ } from '../../../runtime/text.js';
import { decodeEntities } from '../../../kit/Interpolate.js';

/*
 * The About pages' tab strip: its five tabs (what classic about.php, credits.php, freedoms.php,
 * privacy.php and contribute.php print, in that order), the page each one is at in each admin,
 * and the line under each tab's heading.
 */

// Labels are read when used: the translations load after this module.
const tab = ( id, file, label ) => ( { id, file, get label() { return decodeEntities( label() ); } } );

/** The tabs, in the strip's order: `{ id, file, label }`. */
export const TABS = Object.freeze( [
	tab( 'about', 'about.php', () => __( 'What&#8217;s New', 'default' ) ),
	tab( 'credits', 'credits.php', () => __( 'Credits', 'default' ) ),
	tab( 'freedoms', 'freedoms.php', () => __( 'Freedoms', 'default' ) ),
	tab( 'privacy', 'privacy.php', () => __( 'Privacy', 'default' ) ),
	tab( 'contribute', 'contribute.php', () => __( 'Get Involved', 'default' ) ),
] );

const PREFIXES = { network: 'network/', user: 'user/' };

/**
 * The page of a tab, relative to `wp-admin/`: `about.php`, `network/credits.php`, `user/privacy.php`.
 *
 * @param {string} id      The tab (`about`, `credits`, `freedoms`, `privacy`, `contribute`).
 * @param {string} context The admin (`site`, `network`, `user`).
 * @return {string} The path.
 */
export function tabPath( id, context ) {
	const found = TABS.find( ( item ) => item.id === id ) ?? TABS[ 0 ];
	return ( Object.hasOwn( PREFIXES, context ) ? PREFIXES[ context ] : '' ) + found.file;
}

/**
 * The line under a tab's heading, or null for none (What's New has none).
 *
 * @param {string} id The tab.
 * @return {string|null} The text.
 */
export function headerText( id ) {
	switch ( id ) {
		case 'credits':
			return __( 'Created by a worldwide team of passionate individuals', 'default' );
		case 'freedoms':
			return __( 'WordPress is free and open source software', 'default' );
		case 'privacy':
			return __( 'WordPress.org takes privacy and transparency very seriously', 'default' );
		case 'contribute':
			return __( 'Be the future of WordPress', 'default' );
		default:
			return null;
	}
}

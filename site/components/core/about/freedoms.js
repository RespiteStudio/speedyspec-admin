import { __ } from '../../../runtime/text.js';
import Interpolate from '../../../kit/Interpolate.js';
import { adminHref } from '../dashboard-parts/links.js';

// A link's address is the argument its placeholder took.
const LINK = { a: ( [ href ] ) => ( { href } ) };

/**
 * The address of a link of the data: `{ path }` an admin page (relative to `wp-admin/`), `{ url }`
 * an address as it is (Interpolate keeps only http(s) and mailto links). '' gives no link.
 */
const addressOf = ( link ) => ( typeof link?.path === 'string' ? adminHref( link.path ) : ( typeof link?.url === 'string' ? link.url : '' ) );

/** The Freedoms tab (wp-admin/freedoms.php): the license, the four freedoms, trademark and plugins. */
export default {
	name: 'AboutFreedoms',
	components: { Interpolate },
	props: {
		data: { type: Object, required: true },
	},
	setup( props ) {
		const image = ( n ) => adminHref( 'images/freedom-' + n + '.svg?ver=6.5' );
		const freedoms = () => [
			{ image: image( 1 ), title: __( 'The 1st Freedom', 'default' ), text: __( 'To run the program for any purpose.', 'default' ) },
			{ image: image( 2 ), title: __( 'The 2nd Freedom', 'default' ), text: __( 'To study how the program works and change it to make it do what you wish.', 'default' ) },
			{ image: image( 3 ), title: __( 'The 3rd Freedom', 'default' ), text: __( 'To redistribute.', 'default' ) },
			{ image: image( 4 ), title: __( 'The 4th Freedom', 'default' ), text: __( 'To distribute copies of your modified versions to others.', 'default' ) },
		];
		return {
			LINK,
			freedoms,
			/* translators: %s: https://wordpress.org/about/license/ */
			license: () => __( 'WordPress comes with some awesome, worldview-changing rights courtesy of its <a href="%s">license</a>, the GPL.', 'default' ),
			licenseUrl: () => __( 'https://wordpress.org/about/license/', 'default' ),
			/* translators: %s: https://wordpressfoundation.org/trademark-policy/ */
			trademark: () => __( 'WordPress grows when people like you tell their friends about it, and the thousands of businesses and services that are built on and around WordPress share that fact with their users. The WordPress community is flattered every time someone spreads the good word, just make sure to <a href="%s">check out the WordPress Foundation trademark guidelines</a> first.', 'default' ),
			trademarkUrl: 'https://wordpressfoundation.org/trademark-policy/',
			/* translators: 1: URL to Plugins screen, 2: URL to Themes screen, 3: https://wordpress.org/about/license/ */
			directory: () => __( 'Every plugin and theme in WordPress.org&#8217;s directory is 100%% GPL or a similarly free and compatible license, so you can feel safe finding <a href="%1$s">plugins</a> and <a href="%2$s">themes</a> there. If you get a plugin or theme from another source, make sure to <a href="%3$s">ask them if it&#8217;s GPL</a> first. If they do not respect the WordPress license, it is not recommended to use them.', 'default' ),
			directoryArgs: () => [ addressOf( props.data.links?.plugins ), addressOf( props.data.links?.themes ), __( 'https://wordpress.org/about/license/', 'default' ) ],
		};
	},
	template: `
		<div class="about__section is-feature">
			<p class="about-description"><Interpolate :text="license()" :args="[ licenseUrl() ]" :tags="LINK" /></p>
		</div>
		<div class="about__section has-2-columns">
			<div v-for="freedom in freedoms()" :key="freedom.image" class="column aligncenter">
				<img class="freedom-image" :src="freedom.image" alt="" />
				<h2 class="is-smaller-heading">{{ freedom.title }}</h2>
				<p>{{ freedom.text }}</p>
			</div>
		</div>
		<div class="about__section has-1-column">
			<div class="column">
				<p><Interpolate :text="trademark()" :args="[ trademarkUrl ]" :tags="LINK" /></p>
				<p><Interpolate :text="directory()" :args="directoryArgs()" :tags="LINK" /></p>
			</div>
		</div>
	`,
};

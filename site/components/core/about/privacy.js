import { __ } from '../../../runtime/text.js';
import Interpolate from '../../../kit/Interpolate.js';
import { adminHref } from '../dashboard-parts/links.js';

// A link's address is the argument its placeholder took.
const LINK = { a: ( [ href ] ) => ( { href } ) };

/** The Privacy tab (wp-admin/privacy.php): the image beside three paragraphs. */
export default {
	name: 'AboutPrivacy',
	components: { Interpolate },
	props: {
		data: { type: Object, required: true },
	},
	setup() {
		return {
			LINK,
			image: () => adminHref( 'images/privacy.svg?ver=6.5' ),
			intro: () => __( 'From time to time, your WordPress site may send data to WordPress.org &#8212; including, but not limited to &#8212; the version you are using, and a list of installed plugins and themes.', 'default' ),
			/* translators: %s: https://wordpress.org/about/stats/ */
			usage: () => __( 'This data is used to provide general enhancements to WordPress, which includes helping to protect your site by finding and automatically installing new updates. It is also used to calculate statistics, such as those shown on the <a href="%s">WordPress.org stats page</a>.', 'default' ),
			statsUrl: () => __( 'https://wordpress.org/about/stats/', 'default' ),
			/* translators: %s: https://wordpress.org/about/privacy/ */
			policy: () => __( 'WordPress.org takes privacy and transparency very seriously. To learn more about what data is collected, and how it is used, please visit <a href="%s">the WordPress.org Privacy Policy</a>.', 'default' ),
			policyUrl: () => __( 'https://wordpress.org/about/privacy/', 'default' ),
		};
	},
	template: `
		<div class="about__section has-2-columns is-wider-right">
			<div class="column about__image">
				<img class="privacy-image" :src="image()" alt="" />
			</div>
			<div class="column is-vertically-aligned-center">
				<p><Interpolate :text="intro()" /></p>
				<p><Interpolate :text="usage()" :args="[ statsUrl() ]" :tags="LINK" /></p>
				<p><Interpolate :text="policy()" :args="[ policyUrl() ]" :tags="LINK" /></p>
			</div>
		</div>
	`,
};

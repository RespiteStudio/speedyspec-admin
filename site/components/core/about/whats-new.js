import { computed } from 'vue';
import { __, sprintf } from '../../../runtime/text.js';
import Interpolate, { decodeEntities } from '../../../kit/Interpolate.js';
import { adminHref } from '../dashboard-parts/links.js';

// The release whose features the page describes (about.php); another release shows no features.
const KNOWN_RELEASE = '7.1';

const IMAGE = ( n ) => 'https://s.w.org/images/core/7.1/about-feature-0' + n + '.webp?ver=20260814';
const CARD_HEADING_STYLE = 'margin-top: calc(var(--gap) / 2); margin-bottom: calc(var(--gap) / 2);';

// A link's address is the argument its placeholder took.
const LINK = { a: ( [ href ] ) => ( { href } ) };


/**
 * The What's New tab (wp-admin/about.php): the welcome, the release's features (only for the
 * release the page describes), the release page, the badge and Learn more, the release notes
 * and field guide cards, and the links back. What belongs to that release alone (the subheading,
 * the features and the badge, whose art draws its number) shows only for it. The icons are the
 * SVGs of about.php, verbatim in the template.
 */
export default {
	name: 'AboutWhatsNew',
	components: { Interpolate },
	props: {
		data: { type: Object, required: true },
	},
	setup( props ) {
		const major = computed( () => String( props.data.version?.major ?? '' ) );
		const features = () => [
			{
				image: 1,
				title: __( 'Apply responsive styles', 'default' ),
				lead: __( 'Style content your way, on every screen.', 'default' ),
				text: __( 'WordPress 7.1 takes a major step toward built-in responsive design. Set how a block looks at different screen sizes directly in the editor, for both Global Styles and individual blocks, all without writing custom CSS.', 'default' ),
			},
			{
				image: 2,
				title: __( 'Admin bar, now in every editor', 'default' ),
				lead: __( 'Consistent navigation, from dashboard to editor.', 'default' ),
				text: __( 'The admin bar now stays with you across all editors, so you always know where you are. The admin bar also gets a small visual refresh.', 'default' ),
			},
			{
				image: 3,
				title: __( 'A new way to crop', 'default' ),
				lead: __( 'One dedicated workflow for editing your images.', 'default' ),
				text: __( 'A new media editor modal replaces the old inline cropping tool, bringing freeform and aspect-ratio cropping, flip, precise rotation, and metadata editing together in a single streamlined workflow. The familiar Crop button still gets you there, now opening a dedicated space to crop, rotate, and adjust images before publishing.', 'default' ),
			},
			{
				image: 4,
				title: __( 'Inline notes with mentions and rich text', 'default' ),
				lead: __( 'More ways to leave feedback.', 'default' ),
				text: __( 'Notes now support rich text and @mentions. Add bold, italic, code, and links so feedback reads clearly. Type &#8220;@&#8221; to pull up a list of collaborators to tag the right person directly, with built-in email notifications. Leave a note on a specific text selection instead of an entire block. Start more than one conversation on the same block. Collapse long notes to keep the margin tidy.', 'default' ),
			},
		].map( ( feature ) => ( { ...feature, src: IMAGE( feature.image ), text: decodeEntities( feature.text ) } ) );
		const returnLinks = computed( () => ( Array.isArray( props.data.returnLinks ) ? props.data.returnLinks : [] ).map( ( link ) => ( { href: adminHref( link.path ), label: link.label } ) ) );
		const links = computed( () => props.data.releaseLinks ?? {} );
		return {
			LINK,
			CARD_HEADING_STYLE,
			showFeatures: computed( () => props.data.release === KNOWN_RELEASE ),
			features,
			returnLinks,
			links,
			badge: () => adminHref( 'images/about-release-badge.svg?ver=7.1' ),
			badgeAlt: computed( () => props.data.heading?.title ?? '' ),
			/* translators: %s: Version number. */
			welcome: () => sprintf( __( 'Welcome to WordPress %s', 'default' ), major.value ),
			subheading: () => decodeEntities( __( 'WordPress 7.1 makes styling and collaborating easier. Style how all blocks look across screen sizes and how the Button block responds to hover, focus, and active states, all without writing custom CSS. A streamlined media editor brings cropping, rotation, and metadata editing together in one workflow. Notes now support rich text and @mentions, and the admin bar travels with you into every editor, so the tools you rely on stay with you wherever you&#8217;re working.', 'default' ) ),
			improvedTitle: () => __( 'Improved media handling', 'default' ),
			improvedText: () => decodeEntities( __( 'Image compression, resizing, and thumbnail generation now happen in the browser, via a WebAssembly build of libvips, so large uploads won&#8217;t hit PHP memory limits or time out on shared hosts. This also frees up server CPU and memory, while producing smaller files for visitors. Media handling includes built-in support for AVIF, HEIC and HDR gain maps.', 'default' ) ),
			accessibilityTitle: () => __( 'Accessibility', 'default' ),
			accessibilityText: () => __( 'WordPress 7.1 continues to polish accessibility across WordPress Core and Gutenberg, advancing the goals to meet accessibility standards. In this release, high impact changes include the new accessible tooltips API, improved predictability for screen readers, and improved labeling in many places in the admin. The editor adds extensive improvements to navigation and interaction.', 'default' ),
			muchMore: () => __( 'And much more', 'default' ),
			/* translators: %s: Version number. */
			muchMoreText: () => sprintf( __( 'For a comprehensive overview of all the new features and enhancements in WordPress %s, please visit the feature-showcase website.', 'default' ), major.value ),
			seeEverything: () => __( 'See everything new', 'default' ),
			/* translators: %s: Version number. */
			learnMore: () => sprintf( __( 'Learn more about WordPress %s', 'default' ), major.value ),
			/* translators: 1: Learn WordPress link, 2: Workshops link. */
			learnText: () => __( '<a href="%1$s">Learn WordPress</a> is a free resource for new and experienced WordPress users. Learn is stocked with how-to videos on using various features in WordPress, <a href="%2$s">interactive workshops</a> for exploring topics in-depth, and lesson plans for diving deep into specific areas of WordPress.', 'default' ),
			learnArgs: [ 'https://learn.wordpress.org/', 'https://learn.wordpress.org/online-workshops/' ],
			/* translators: %s: WordPress version number. */
			notesTitle: () => sprintf( __( 'WordPress %s Release Notes', 'default' ), major.value ),
			/* translators: %s: WordPress version number. */
			notesText: () => sprintf( __( 'Read the WordPress %s Release Notes for information on installation, enhancements, fixed issues, release contributors, learning resources, and the list of file changes.', 'default' ), major.value ),
			/* translators: %s: WordPress version number. */
			guideTitle: () => sprintf( __( 'WordPress %s Field Guide', 'default' ), major.value ),
			/* translators: %s: WordPress version number. */
			guideText: () => sprintf( __( 'Explore the WordPress %s Field Guide. Learn about the changes in this release with detailed developer notes to help you build with WordPress.', 'default' ), major.value ),
		};
	},
	template: `
		<div class="about__section">
			<div class="column is-left-padding-zero is-right-padding-zero">
				<h2>{{ welcome() }}</h2>
				<p v-if="showFeatures" class="is-subheading">{{ subheading() }}</p>
			</div>
		</div>

		<template v-if="showFeatures">
			<div v-for="( feature, index ) in features()" :key="feature.image" class="about__section has-2-columns">
				<template v-if="index % 2 === 0">
					<div class="column is-vertically-aligned-center is-left-padding-zero">
						<h3>{{ feature.title }}</h3>
						<p><strong>{{ feature.lead }}</strong><br />{{ feature.text }}</p>
					</div>
					<div class="column is-vertically-aligned-center is-right-padding-zero">
						<div class="about__image"><img :loading="index === 0 ? undefined : 'lazy'" :src="feature.src" alt="" height="900" width="900" /></div>
					</div>
				</template>
				<template v-else>
					<div class="column is-vertically-aligned-center is-left-padding-zero">
						<div class="about__image"><img loading="lazy" :src="feature.src" alt="" height="900" width="900" /></div>
					</div>
					<div class="column is-vertically-aligned-center is-right-padding-zero">
						<h3>{{ feature.title }}</h3>
						<p><strong>{{ feature.lead }}</strong><br />{{ feature.text }}</p>
					</div>
				</template>
			</div>

			<hr class="is-invisible is-large" />

			<div class="about__section has-2-columns">
				<div class="column is-left-padding-zero">
					<div class="about__image"><svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path fill="#1e1e1e" d="M32.455 17.72a1.592 1.592 0 0 1 .599 2.195l-7.637 12.99a1.653 1.653 0 0 1-2.235.589 1.592 1.592 0 0 1-.599-2.195l7.637-12.99a1.653 1.653 0 0 1 2.235-.589ZM13.774 23.21a1.653 1.653 0 0 0-2.236.589 1.592 1.592 0 0 0 .6 2.195l.944.536c.783.444 1.783.18 2.235-.588a1.592 1.592 0 0 0-.599-2.196l-.944-.535ZM16.432 17.72a1.653 1.653 0 0 1 2.236.588l.545.928a1.592 1.592 0 0 1-.599 2.196 1.653 1.653 0 0 1-2.235-.588l-.546-.928a1.592 1.592 0 0 1 .6-2.196ZM25.637 16.5c0-.888-.733-1.607-1.637-1.607s-1.636.72-1.636 1.607v1.071c0 .888.732 1.608 1.636 1.608.904 0 1.637-.72 1.637-1.608V16.5Z"/><path fill="#1e1e1e" fill-rule="evenodd" d="M4.91 27.75C4.91 17.395 13.455 9 24 9s19.091 8.395 19.091 18.75c0 3.909-1.22 7.542-3.305 10.548l-.488.702H8.702l-.488-.702A18.438 18.438 0 0 1 4.91 27.75ZM24 12.214c-8.736 0-15.818 6.956-15.818 15.536 0 2.943.832 5.692 2.277 8.036h27.082a15.25 15.25 0 0 0 2.277-8.036c0-8.58-7.082-15.536-15.818-15.536Z" clip-rule="evenodd"/></svg></div>
					<h3>{{ improvedTitle() }}</h3>
					<p>{{ improvedText() }}</p>
				</div>
				<div class="column is-right-padding-zero">
					<div class="about__image"><svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path fill="#1e1e1e" d="M24 13.84c-.752 0-1.397-.287-1.936-.86a2.902 2.902 0 0 1-.809-2.06c0-.8.27-1.487.809-2.06S23.248 8 24 8c.753 0 1.398.287 1.937.86.54.573.809 1.26.809 2.06s-.27 1.487-.809 2.06-1.184.86-1.937.86ZM19.976 40V18.68a69.562 69.562 0 0 1-4.945-.56 45.877 45.877 0 0 1-4.57-.92l.565-2.4a46.79 46.79 0 0 0 6.356 1.14c2.106.227 4.312.34 6.618.34 2.307 0 4.513-.113 6.62-.34a46.786 46.786 0 0 0 6.355-1.14l.564 2.4c-1.454.373-2.977.68-4.57.92a69.55 69.55 0 0 1-4.945.56V40h-2.256V29.6h-3.535V40h-2.257Z"/></svg></div>
					<h3>{{ accessibilityTitle() }}</h3>
					<p>{{ accessibilityText() }}</p>
				</div>
			</div>

			<hr class="is-invisible is-large" style="margin-bottom:calc(2 * var(--gap));" />
		</template>

		<div class="about__section has-2-columns is-wider-left has-subtle-background-color is-feature">
			<h3 class="is-section-header">{{ muchMore() }}</h3>
			<div class="column">
				<p>{{ muchMoreText() }}</p>
			</div>
			<div class="column aligncenter">
				<div class="about__image">
					<a :href="links.releasePage" class="button button-primary button-hero">{{ seeEverything() }}</a>
				</div>
			</div>
		</div>

		<hr class="is-large" style="margin-top:calc(2 * var(--gap));" />

		<div class="about__section has-3-columns">
			<div class="column about__image is-vertically-aligned-top is-left-padding-zero">
				<img v-if="showFeatures" :src="badge()" :alt="badgeAlt" height="280" width="280" />
			</div>
			<div class="column is-vertically-aligned-center is-right-padding-zero" style="grid-column-end:span 2">
				<h3>{{ learnMore() }}</h3>
				<p><Interpolate :text="learnText()" :args="learnArgs" :tags="LINK" /></p>
			</div>
		</div>

		<div class="about__section has-2-columns">
			<div class="column is-left-padding-zero">
				<div class="about__image"><svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path fill="#1e1e1e" d="M32 15.5H16v3h16v-3ZM16 22h16v3H16v-3ZM28 28.5H16v3h12v-3Z"/><path fill="#1e1e1e" fill-rule="evenodd" d="M34 8H14a4 4 0 0 0-4 4v24a4 4 0 0 0 4 4h20a4 4 0 0 0 4-4V12a4 4 0 0 0-4-4Zm-20 3h20a1 1 0 0 1 1 1v24a1 1 0 0 1-1 1H14a1 1 0 0 1-1-1V12a1 1 0 0 1 1-1Z" clip-rule="evenodd"/></svg></div>
				<h4 :style="CARD_HEADING_STYLE"><a :href="links.releaseNotes">{{ notesTitle() }}</a></h4>
				<p>{{ notesText() }}</p>
			</div>
			<div class="column is-right-padding-zero">
				<div class="about__image"><svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path fill="#1e1e1e" stroke="#fff" stroke-width=".5" d="M26.5 24.25h13.75v11.5h-14v8h-3.5v-8H12.604L8.09 31.237a1.75 1.75 0 0 1 0-2.474l4.513-4.513H22.75v-4.5h-14V8.25h14v-4h3.5v4h10.146l4.513 4.513a1.75 1.75 0 0 1 0 2.474l-4.513 4.513H26.25v4.5h.25ZM12.25 16v.25h22.704l.073-.073 1.293-1.293a1.25 1.25 0 0 0 0-1.768l-1.293-1.293-.073-.073H12.25V16Zm1.723 16.177.073.073H36.75v-4.5H14.046l-.073.073-1.293 1.293a1.25 1.25 0 0 0 0 1.768l1.293 1.293Z"/></svg></div>
				<h4 :style="CARD_HEADING_STYLE"><a :href="links.fieldGuide">{{ guideTitle() }}</a></h4>
				<p>{{ guideText() }}</p>
			</div>
		</div>

		<hr class="is-large" />

		<div class="return-to-dashboard"><template v-for="( link, index ) in returnLinks" :key="index"><template v-if="index > 0"> | </template><a :href="link.href">{{ link.label }}</a></template></div>
	`,
};

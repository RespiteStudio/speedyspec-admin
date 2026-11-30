import { __ } from '../../../runtime/text.js';
import Interpolate from '../../../kit/Interpolate.js';
import { adminHref } from '../dashboard-parts/links.js';

const BOLD = { strong: {} };
const LINK = { a: ( [ href ] ) => ( { href } ) };

/** The Get Involved tab (wp-admin/contribute.php): why and how to contribute, and the teams. */
export default {
	name: 'AboutContribute',
	components: { Interpolate },
	props: {
		data: { type: Object, required: true },
	},
	setup() {
		const image = ( name ) => adminHref( 'images/' + name + '.svg?ver=6.5' );
		return {
			BOLD,
			LINK,
			images: { main: image( 'contribute-main' ), noCode: image( 'contribute-no-code' ), code: image( 'contribute-code' ) },
			reasons: () => [
				__( 'Be part of a global open source community.', 'default' ),
				__( 'Apply your skills or learn new ones.', 'default' ),
				__( 'Grow your network and make friends.', 'default' ),
			],
			noCodeItems: () => [
				__( '<strong>Share</strong> your knowledge in the WordPress support forums.', 'default' ),
				__( '<strong>Write</strong> or improve documentation for WordPress.', 'default' ),
				__( '<strong>Translate</strong> WordPress into your local language.', 'default' ),
				__( '<strong>Create</strong> and improve WordPress educational materials.', 'default' ),
				__( '<strong>Promote</strong> the WordPress project to your community.', 'default' ),
				__( '<strong>Curate</strong> submissions or take photos for the Photo Directory.', 'default' ),
				__( '<strong>Organize</strong> or participate in local Meetups and WordCamps.', 'default' ),
				__( '<strong>Lend</strong> your creative imagination to the WordPress UI design.', 'default' ),
				__( '<strong>Edit</strong> videos and add captions to WordPress.tv.', 'default' ),
				__( '<strong>Explore</strong> ways to reduce the environmental impact of websites.', 'default' ),
			],
			codeItems: () => [
				__( '<strong>Find</strong> and report bugs in the WordPress core software.', 'default' ),
				__( '<strong>Test</strong> new releases and proposed features for the Block Editor.', 'default' ),
				__( '<strong>Write</strong> and submit patches to fix bugs or help build new features.', 'default' ),
				__( '<strong>Contribute</strong> to the code, improve the UX, and test the WordPress app.', 'default' ),
			],
			languages: () => [
				__( 'WordPress Core and Block Editor: HTML, CSS, PHP, SQL, JavaScript, and React.', 'default' ),
				__( 'WordPress app: Kotlin, Java, Swift, Objective-C, Vue, Python, and TypeScript.', 'default' ),
			],
			teamsUrl: () => __( 'https://make.wordpress.org/contribute/', 'default' ),
			text: {
				intro: () => __( 'Do you use WordPress for work, for personal projects, or even just for fun? You can help shape the long-term success of the open source project that powers millions of websites around the world.', 'default' ),
				join: () => __( 'Join the diverse WordPress contributor community and connect with other people who are passionate about maintaining a free and open web.', 'default' ),
				noCodeHeading: () => __( 'No-code contribution', 'default' ),
				noCode: () => __( 'WordPress may thrive on technical contributions, but you don&#8217;t have to code to contribute. Here are some of the ways you can make an impact without writing a single line of code:', 'default' ),
				codeHeading: () => __( 'Code-based contribution', 'default' ),
				code: () => __( 'If you do code, or want to learn how, you can contribute technically in numerous ways:', 'default' ),
				technologies: () => __( 'WordPress embraces new technologies, while being committed to backward compatibility. The WordPress project uses the following languages and libraries:', 'default' ),
				shapeHeading: () => __( 'Shape the future of the web with WordPress', 'default' ),
				shape: () => __( 'Finding the area that aligns with your skills and interests is the first step toward meaningful contribution. With more than 20 Make WordPress teams working on different parts of the open source WordPress project, there&#8217;s a place for everyone, no matter what your skill set is.', 'default' ),
				team: () => __( 'Find your team &rarr;', 'default' ),
			},
		};
	},
	template: `
		<div class="about__section has-2-columns is-wider-right">
			<div class="column">
				<img :src="images.main" alt="" width="290" height="290" />
			</div>
			<div class="column is-vertically-aligned-center">
				<p>{{ text.intro() }}</p>
				<p>{{ text.join() }}</p>
				<ul>
					<li v-for="item in reasons()" :key="item">{{ item }}</li>
				</ul>
			</div>
		</div>
		<div class="about__section has-2-columns is-wider-left">
			<div class="column is-vertically-aligned-center">
				<h2 class="is-smaller-heading">{{ text.noCodeHeading() }}</h2>
				<p><Interpolate :text="text.noCode()" /></p>
				<ul>
					<li v-for="item in noCodeItems()" :key="item"><Interpolate :text="item" :tags="BOLD" /></li>
				</ul>
			</div>
			<div class="column">
				<img :src="images.noCode" alt="" width="290" height="290" />
			</div>
		</div>
		<div class="about__section has-2-columns is-wider-right">
			<div class="column">
				<img :src="images.code" alt="" width="290" height="290" />
			</div>
			<div class="column is-vertically-aligned-center">
				<h2 class="is-smaller-heading">{{ text.codeHeading() }}</h2>
				<p>{{ text.code() }}</p>
				<ul>
					<li v-for="item in codeItems()" :key="item"><Interpolate :text="item" :tags="BOLD" /></li>
				</ul>
				<p>{{ text.technologies() }}</p>
				<ul>
					<li v-for="item in languages()" :key="item">{{ item }}</li>
				</ul>
			</div>
		</div>
		<div class="about__section is-feature has-subtle-background-color">
			<div class="column">
				<h2>{{ text.shapeHeading() }}</h2>
				<p><Interpolate :text="text.shape()" /></p>
				<p><a :href="teamsUrl()"><Interpolate :text="text.team()" /></a></p>
			</div>
		</div>
	`,
};

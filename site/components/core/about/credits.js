import { __ } from '../../../runtime/text.js';
import Interpolate from '../../../kit/Interpolate.js';
import InlineMarkup from '../../../kit/InlineMarkup.js';

// A link's address is the argument its placeholder took.
const LINK = { a: ( [ href ] ) => ( { href } ) };

/**
 * The Credits tab (wp-admin/credits.php): the invitation to contribute and, when WordPress.org
 * answered, the blocks of contributors (people with their avatars, and lists of links). Names,
 * titles and avatars are text and attributes; a list's markup goes through InlineMarkup.
 */
export default {
	name: 'AboutCredits',
	components: { Interpolate, InlineMarkup },
	props: {
		data: { type: Object, required: true },
	},
	setup( props ) {
		return {
			LINK,
			blocks: () => ( Array.isArray( props.data.credits?.blocks ) ? props.data.credits.blocks : [] ),
			groups: ( block ) => ( Array.isArray( block?.groups ) ? block.groups : [] ),
			people: ( group ) => ( Array.isArray( group?.people ) ? group.people : [] ),
			/* translators: 1: https://wordpress.org/about/ */
			created: () => __( 'WordPress is created by a <a href="%1$s">worldwide team</a> of passionate individuals.', 'default' ),
			aboutUrl: () => __( 'https://wordpress.org/about/', 'default' ),
			invitation: () => __( 'Want to see your name in lights on this page?', 'default' ),
			involved: () => __( 'Get involved in WordPress.', 'default' ),
			involvedUrl: () => __( 'https://make.wordpress.org/contribute/', 'default' ),
		};
	},
	template: `
		<div class="about__section has-1-column has-gutters">
			<div class="column aligncenter">
				<p v-if="data.credits">
					{{ invitation() }}
					<br />
					<a :href="involvedUrl()">{{ involved() }}</a>
				</p>
				<p v-else>
					<Interpolate :text="created()" :args="[ aboutUrl() ]" :tags="LINK" />
					<br />
					<a :href="involvedUrl()">{{ involved() }}</a>
				</p>
			</div>
		</div>
		<template v-if="data.credits">
			<template v-for="( block, index ) in blocks()" :key="block.id">
				<hr :class="{ 'is-large': index === 0 }" />
				<div class="about__section">
					<div :class="[ 'column', { 'is-edge-to-edge': block.id === 'core' } ]">
						<template v-for="group in groups( block )" :key="group.slug">
							<h2 v-if="group.title" class="wp-people-group-title">{{ group.title }}</h2>
							<ul v-if="group.type === 'people'" :class="[ 'wp-people-group', { compact: group.compact } ]" :id="'wp-people-group-' + group.slug">
								<li v-for="person in people( group )" :key="person.username" class="wp-person" :id="'wp-person-' + person.username">
									<a :href="person.profileUrl" class="web"><span class="wp-person-avatar"><img :src="person.avatar?.src" :srcset="person.avatar?.src2x ? person.avatar.src2x + ' 2x' : undefined" class="gravatar" alt="" /></span>{{ person.name }}</a>
									<span v-if="person.title" class="title">{{ person.title }}</span>
								</li>
							</ul>
							<p v-else class="wp-credits-list"><InlineMarkup :html="group.markup ?? ''" /></p>
						</template>
					</div>
				</div>
			</template>
		</template>
	`,
};

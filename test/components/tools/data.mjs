// What wp_admin_get_tools() answers for Available Tools (wp-includes/admin/tools-page.php), built
// for the Tools page's component tests, and the page mounted the way the router mounts it. A test
// passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

/** The converter card, as wp_admin_get_tools() gives it to a user who may import and manage terms. */
export const CONVERTER = {
	id: 'converter',
	title: 'Categories and Tags Converter',
	markup: 'If you want to convert your categories to tags (or vice versa), use the <a href="import.php">Categories and Tags Converter</a> available from the Import screen.',
};

/** The page's data. `over` replaces any of its keys. */
export const toolsData = ( over = {} ) => ( {
	title: 'Tools',
	bodyClasses: [ 'tools-php' ],
	cards: [ CONVERTER ],
	toolBoxHtml: null,
	...over,
} );

export const loadContracts = () => fillContracts( [ 'tools' ] );

/** A host that records the frame's titles. */
export function host() {
	const record = { titles: [] };
	record.provide = {
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: { origin: 'http://localhost', pathname: '/wp-admin/tools.php', search: '' },
	};
	return record;
}

/** Mounts Available Tools (`core/tools`) with `data`. */
export async function mountTools( data = toolsData(), record = host() ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/tools', data, page: { path: 'tools.php', title: 'Tools' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

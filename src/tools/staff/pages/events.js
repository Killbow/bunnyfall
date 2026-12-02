// The Events page in the panel's navigation. Its contents live in ../events.js (owned by the staff events work).
import { page } from '../nav.js';
import { eventsPage } from '../events.js';

page({ key: 'events', label: 'Events', nav: true, admin: true, hint: 'Start, watch and end staff events', draw: (root) => eventsPage(root) });

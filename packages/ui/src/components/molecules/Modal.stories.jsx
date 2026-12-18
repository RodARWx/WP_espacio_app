import { Modal } from './Modal.jsx';

export default { title: 'Molecules/Modal', component: Modal, tags: ['autodocs'] };
export const Default = { args: { open: true, title: 'Confirm booking', children: 'Do you want to confirm this reservation?' } };
export const Closed = { args: { open: false, title: 'Closed modal', children: 'Nothing is rendered when open is false.' } };

import { Select } from './Select.jsx';

export default { title: 'Atoms/Select', component: Select, tags: ['autodocs'] };
export const Default = { args: { id: 'select-default', label: 'Role', options: [{ value: 'student', label: 'Student' }, { value: 'admin', label: 'Admin' }] } };
export const Error = { args: { id: 'select-error', label: 'Role', error: 'Select a role.', options: [{ value: '', label: 'Choose...' }] } };

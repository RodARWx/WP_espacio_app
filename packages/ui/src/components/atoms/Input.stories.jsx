import { Input } from './Input.jsx';

export default { title: 'Atoms/Input', component: Input, tags: ['autodocs'] };
export const Default = { args: { id: 'input-default', label: 'Email', placeholder: 'name@example.com' } };
export const Focus = { args: { id: 'input-focus', label: 'Focused', className: 'force-focus' } };
export const Error = { args: { id: 'input-error', label: 'Email', error: 'Enter a valid email address.' } };

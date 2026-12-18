import { Button } from './Button.jsx';

export default { title: 'Atoms/Button', component: Button, tags: ['autodocs'] };
export const Default = { args: { children: 'Reserve space' } };
export const Hover = { args: { children: 'Hover state', className: 'force-hover' } };
export const Focus = { args: { children: 'Focus state', className: 'force-focus' } };
export const Disabled = { args: { children: 'Disabled', disabled: true } };
export const Danger = { args: { children: 'Delete booking', variant: 'danger' } };

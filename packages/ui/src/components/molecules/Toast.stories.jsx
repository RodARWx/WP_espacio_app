import { Toast } from './Toast.jsx';

export default { title: 'Molecules/Toast', component: Toast, tags: ['autodocs'] };
export const Success = { args: { tone: 'success', message: 'Booking confirmed.' } };
export const Warning = { args: { tone: 'warning', message: 'Slot lock expires in 2 minutes.' } };
export const Danger = { args: { tone: 'danger', message: 'Payment could not be processed.' } };

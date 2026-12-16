import toast from 'react-hot-toast';

/** Short messages at the bottom of the screen. Replaces browser alert() pop-ups. */
export const notify = {
  ok: (message: string) => toast(message),
  bad: (message?: string) => toast.error(message || 'Something went wrong. Please try again.', { duration: 6000 }),
};

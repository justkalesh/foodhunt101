import toast from 'react-hot-toast';

/**
 * Short messages at the bottom of the screen. Replaces browser alert() pop-ups.
 * Pass the same `id` to `working` and then `ok`/`bad`, and one message updates in place
 * instead of a new one stacking on top.
 */
export const notify = {
  ok: (message: string, id?: string) => toast(message, id ? { id } : undefined),
  bad: (message?: string, id?: string) => toast.error(message || 'Something went wrong. Please try again.', { duration: 6000, ...(id && { id }) }),
  /** Stays up, with a spinner, until `ok` or `bad` is called with the same id */
  working: (message: string, id: string) => toast.loading(message, { id }),
};

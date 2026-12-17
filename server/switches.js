// Turns unfinished features on and off, for the app and the server together.

/**
 * LPU email verification. Off because LPU's mail filter doesn't deliver our codes.
 * While off, the app says "coming soon" and the server refuses to send or check codes.
 * @type {boolean}
 */
export const LPU_VERIFICATION_ON = false;

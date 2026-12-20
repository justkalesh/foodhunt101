import { handleSendPush } from '../../server/sendPush.js';

// Same-origin only: no CORS headers, so other websites can't call this from a visitor's browser
export const onRequestPost = ({ request, env }) => handleSendPush(request, env);

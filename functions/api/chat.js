import { handleChat } from '../../server/chat.js';

// Same-origin only: no CORS headers, so other websites can't call this from a visitor's browser
export const onRequestPost = ({ request, env }) => handleChat(request, env);

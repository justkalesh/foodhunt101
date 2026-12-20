import { handleScanMenu } from '../../server/scanMenu.js';

// Same-origin only: no CORS headers, so other websites can't call this from a visitor's browser
export const onRequestPost = ({ request, env }) => handleScanMenu(request, env);

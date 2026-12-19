import { handleCollegeEmail } from '../../../server/collegeEmail.js';
import { sendCode } from '../../../server/gmailWorkers.js';

export const onRequestPost = ({ request, env }) => handleCollegeEmail('send', request, env, { mail: sendCode });

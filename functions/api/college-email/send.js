import { handleCollegeEmail } from '../../../server/collegeEmail.js';
import { sendCode } from '../../../server/gmail.js';

export const onRequestPost = ({ request, env }) => handleCollegeEmail('send', request, env, { mail: sendCode });

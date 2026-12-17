import { handleCollegeEmail } from '../../../server/collegeEmail.js';

export const onRequestPost = ({ request, env }) => handleCollegeEmail('verify', request, env);

import { handleLogout } from '#lib/server/controllers/users/index.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = handleLogout;

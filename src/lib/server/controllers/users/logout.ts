import { HttpStatus } from '#lib/shared/constants/httpStatus.ts';
import { DEXBOORU_NOTIFICATIONS_SESSION_COOKIE_KEY } from '#lib/server/constants/notifications.ts';
import {
	clearNotificationSessionCookie,
	clearSessionIdCookie,
} from '#lib/server/helpers/cookies.ts';
import { invalidateRemoteNotificationSession } from '#lib/server/helpers/notificationSession.ts';
import logger from '#lib/server/logging/logger.ts';
import { isRedirect, redirect, type RequestEvent } from '@sveltejs/kit';

export async function handleLogout(event: RequestEvent): Promise<never> {
	try {
		const { locals, cookies } = event;

		if (locals.user) {
			const notificationSessionToken = cookies.get(DEXBOORU_NOTIFICATIONS_SESSION_COOKIE_KEY);

			clearSessionIdCookie(cookies);
			clearNotificationSessionCookie(cookies);
			await invalidateRemoteNotificationSession(notificationSessionToken);
		}

		redirect(HttpStatus.Found, '/');
	} catch (error) {
		if (isRedirect(error)) {
			throw error;
		}
		logger.error('Unexpected error during logout', error);
		redirect(HttpStatus.Found, '/');
	}
}

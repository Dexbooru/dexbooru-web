import { building } from '$app/env';

export const RABBITMQ_CONNECT = !building;

export const NOTIFICATION_EXCHANGE = 'notification_events';
export const AI_EVENTS_EXCHANGE = 'ai_events';
export const UPLOAD_EVENTS_EXCHANGE = 'upload_events';
export const MEDIA_UPLOADS_ROUTING_KEY = 'media_uploads';
export const MEDIA_UPLOADS_QUEUE = 'media_uploads';
// Transcoding is slow, so videos must not hold up image uploads.
export const VIDEO_UPLOADS_ROUTING_KEY = 'video_uploads';
export const VIDEO_UPLOADS_QUEUE = 'video_uploads';

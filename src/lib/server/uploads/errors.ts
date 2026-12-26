export const MEDIA_REJECTED_ERROR_CODE = 'MEDIA_REJECTED';

/** The uploaded file itself is unacceptable. The message is safe to show to the uploader. */
export class MediaRejectedError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'MediaRejectedError';
	}
}

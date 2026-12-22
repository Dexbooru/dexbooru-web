import { defineEnvVars } from '@sveltejs/kit/env';

const optionalString = (input: string | undefined) => input ?? '';

export const variables = defineEnvVars({
	APP_URL: { schema: optionalString },
	AWS_CLOUDFRONT_CDN_URL: { schema: optionalString },
	AWS_CLOUDFRONT_ENDPOINT: { schema: optionalString },
	AWS_SQS_POST_CLASSIFICATION_QUEUE_URL: { schema: optionalString },
	DB_REDIS_PASSWORD: { schema: optionalString },
	DB_REDIS_URL: { schema: optionalString },
	DEXBOORU_ML_API_URL: { schema: optionalString },
	DOMAIN: { schema: optionalString },
	JWT_PRIVATE_KEY: { schema: optionalString },
	OAUTH_DISCORD_CLIENT_ID: { schema: optionalString },
	OAUTH_DISCORD_CLIENT_SECRET: { schema: optionalString },
	OAUTH_GITHUB_CLIENT_ID: { schema: optionalString },
	OAUTH_GITHUB_CLIENT_SECRET: { schema: optionalString },
	OAUTH_GOOGLE_CLIENT_ID: { schema: optionalString },
	OAUTH_GOOGLE_CLIENT_SECRET: { schema: optionalString },
	OTP_PRIVATE_KEY: { schema: optionalString },
	RABBITMQ_URL: { schema: optionalString },
	SAUCENAO_API_KEY: { schema: optionalString },
	SMTP_HOST: { schema: optionalString },
	SMTP_PASSWORD: { schema: optionalString },
	SMTP_PORT: { schema: optionalString },
	SMTP_USERNAME: { schema: optionalString },
	WEBHOOK_SECRET: { schema: optionalString },
});

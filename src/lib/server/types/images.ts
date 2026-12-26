export type TImageData = {
	buffers: {
		original: Buffer;
		nsfwPreview?: Buffer;
		preview?: Buffer;
	};
	metadata: {
		original: TImageMetadata;
		nsfwPreview?: TImageMetadata;
		preview?: TImageMetadata;
	};
	/** The compressed MP4, set when the image is its poster. */
	video?: Buffer;
};

export type TImageMetadata = {
	width: number;
	height: number;
};

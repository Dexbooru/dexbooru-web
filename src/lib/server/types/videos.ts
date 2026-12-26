export type TProbedStream = {
	index: number;
	codec: string;
	bitrate: number | null;
};

export type TMediaProbe = {
	durationSeconds: number | null;
	video: TProbedStream | null;
	audio: TProbedStream | null;
};

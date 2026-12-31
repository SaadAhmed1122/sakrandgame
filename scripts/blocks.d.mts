/** See blocks.mjs. */
export function packBlocks(file: string | Buffer, size: number): Promise<{ bc1: Buffer; etc: Buffer }>;
export function unpack(data: Buffer, size: number, form: 'bc1' | 'etc'): Uint8Array;

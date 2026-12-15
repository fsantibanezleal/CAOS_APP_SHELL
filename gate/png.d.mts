import type { Buffer } from 'node:buffer';
export interface PngImage { width: number; height: number; data: Buffer }
export interface PixelRegion { x: number; y: number; w: number; h: number }
export interface PaintedBox extends PixelRegion { painted: number }
export function decodePng(buf: Buffer): PngImage;
/** Uniform or too-small regions have no painted extent. */
export function paintedBox(img: PngImage, region: PixelRegion, threshold?: number): PaintedBox | null;
export function unionArea(rects: readonly PixelRegion[], width: number, height: number, cell?: number): number;

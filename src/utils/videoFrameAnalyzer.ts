import type { TrackedVehicle } from '../types/uml';

export interface VideoAnalysisResult {
  tracks: TrackedVehicle[];
  avgBrightness: number; // 0..255
  isLowLight: boolean;
  motionPercent: number;
}

/**
 * Lightweight real-time client-side frame analyzer for Admin video/webcam diagnostics.
 * Compares consecutive <video> frames on a 160x95 offscreen canvas to detect
 * real moving regions, compute bounding boxes, and measure scene brightness.
 */
export class VideoFrameAnalyzer {
  private offscreen: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private prevPixels: Uint8ClampedArray | null = null;
  private readonly w = 160;
  private readonly h = 95;

  constructor() {
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = this.w;
    this.offscreen.height = this.h;
    this.ctx = this.offscreen.getContext('2d', { willReadFrequently: true });
  }

  reset(): void {
    this.prevPixels = null;
  }

  analyze(video: HTMLVideoElement, targetW = 640, targetH = 380): VideoAnalysisResult | null {
    if (!this.ctx || video.readyState < 2) return null;

    this.ctx.drawImage(video, 0, 0, this.w, this.h);
    const img = this.ctx.getImageData(0, 0, this.w, this.h);
    const data = img.data;

    let lumaSum = 0;
    const totalPixels = this.w * this.h;

    const cols = 16;
    const rows = 10;
    const cellW = this.w / cols;
    const cellH = this.h / rows;
    const activeCells = new Uint8Array(cols * rows);
    let diffPixels = 0;

    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const idx = (y * this.w + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        lumaSum += luma;

        if (this.prevPixels) {
          const pr = this.prevPixels[idx];
          const pg = this.prevPixels[idx + 1];
          const pb = this.prevPixels[idx + 2];
          const diff = Math.abs(r - pr) + Math.abs(g - pg) + Math.abs(b - pb);
          if (diff > 68) {
            diffPixels += 1;
            const c = Math.min(cols - 1, Math.floor(x / cellW));
            const rw = Math.min(rows - 1, Math.floor(y / cellH));
            activeCells[rw * cols + c] += 1;
          }
        }
      }
    }

    this.prevPixels = new Uint8ClampedArray(data);

    const avgBrightness = Math.round(lumaSum / totalPixels);
    const isLowLight = avgBrightness < 75;
    const motionPercent = Number(((diffPixels / totalPixels) * 100).toFixed(1));

    // Connected-component clustering over active grid cells
    const visited = new Uint8Array(cols * rows);
    const tracks: TrackedVehicle[] = [];
    let nextId = 1;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const pos = r * cols + c;
        if (activeCells[pos] < 6 || visited[pos]) continue;

        const queue: Array<[number, number]> = [[r, c]];
        visited[pos] = 1;
        let minC = c;
        let maxC = c;
        let minR = r;
        let maxR = r;
        let score = 0;

        while (queue.length > 0) {
          const [cr, cc] = queue.shift()!;
          score += activeCells[cr * cols + cc];
          minC = Math.min(minC, cc);
          maxC = Math.max(maxC, cc);
          minR = Math.min(minR, cr);
          maxR = Math.max(maxR, cr);

          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = cr + dr;
              const nc = cc + dc;
              if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
                const nPos = nr * cols + nc;
                if (!visited[nPos] && activeCells[nPos] >= 4) {
                  visited[nPos] = 1;
                  queue.push([nr, nc]);
                }
              }
            }
          }
        }

        const bx = Math.round((minC / cols) * targetW);
        const by = Math.round((minR / rows) * targetH);
        const bw = Math.max(36, Math.round(((maxC - minC + 1) / cols) * targetW));
        const bh = Math.max(32, Math.round(((maxR - minR + 1) / rows) * targetH));
        const areaRatio = (bw * bh) / (targetW * targetH);
        const label = areaRatio > 0.08 ? 'Bus' : areaRatio > 0.045 ? 'Truck' : 'Car';
        const confidence = Number(Math.min(0.96, 0.72 + Math.min(0.24, score / 220)).toFixed(2));

        tracks.push({
          trackId: nextId++,
          vx: 0,
          vy: 0,
          stationarySeconds: 0,
          object: {
            objectId: `vid_obj_${nextId}`,
            label,
            confidence,
            bbox: { x: bx, y: by, w: bw, h: bh },
            lane: bx + bw / 2 < targetW / 2 ? 'Northbound Lane A' : 'Southbound Lane B',
          },
        });
      }
    }

    return {
      tracks: tracks.slice(0, 12),
      avgBrightness,
      isLowLight,
      motionPercent,
    };
  }
}

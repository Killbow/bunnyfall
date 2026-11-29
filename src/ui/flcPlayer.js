export class FlcPlayer {
  /**
   * @param {import('../formats/flcFile.js').FlcFile} flcFile
   * @param {object} [opts]
   */
  constructor(flcFile, { loop = false, onAnimEnd = null } = {}) {
    this.flc = flcFile;
    this.loop = loop;
    this.onAnimEnd = onAnimEnd;
    this.playing = false;
    this._timeToNextFrame = 0;
    this._displayed = null;
  }

  get width() { return this.flc?.width ?? 0; }
  get height() { return this.flc?.height ?? 0; }
  get frame() { return this._displayed; }

  start() {
    if (!this.flc || !this.flc.readyToPlay) return false;
    this.flc.currentFrame = 0;
    this._timeToNextFrame = this.flc.frameDelay;
    this._displayed = null;
    this.playing = true;
    return true;
  }

  stop() {
    this.playing = false;
    this._displayed = null;
  }

  tick(dt) {
    // Matches DFU's Update order: end check first, then show the current frame, then decode the next.
    if (this.playing && !this.loop && this.flc.currentFrame >= this.flc.header.numOfFrames) {
      this.playing = false;
      this.onAnimEnd?.(this);
      return;
    }
    if (!this.flc || !this.flc.readyToPlay || !this.playing) return;
    this._timeToNextFrame -= dt;
    if (this._timeToNextFrame > 0) return;
    this._timeToNextFrame = this.flc.frameDelay;
    this._displayed = this.flc.getFrame();
    this.flc.bufferNextFrame();
  }
}

const { capabilities, runSafeExec } = require('./systemDetector');

class MediaConversionService {
  /**
   * Convert Audio / Video using FFmpeg
   */
  async convert(inputPath, outputPath, options = {}) {
    if (!capabilities.ffmpeg) {
      throw new Error('FFmpeg binary is not installed on this system. Please install FFmpeg to enable audio and video conversions.');
    }

    const cmd = capabilities.ffmpegPath || 'ffmpeg';
    const args = ['-y', '-i', inputPath];

    if (options.audioBitrate) {
      args.push('-b:a', `${options.audioBitrate}k`);
    }

    if (options.sampleRate) {
      args.push('-ar', String(options.sampleRate));
    }

    if (options.videoBitrate) {
      args.push('-b:v', `${options.videoBitrate}k`);
    }

    if (options.resolution) {
      args.push('-s', options.resolution);
    }

    if (options.fps) {
      args.push('-r', String(options.fps));
    }

    args.push(outputPath);

    await runSafeExec(cmd, args, 300000); // 5 min timeout
    return outputPath;
  }
}

module.exports = new MediaConversionService();

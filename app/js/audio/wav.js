// WAV encode (16-bit PCM mono) and decode (PCM 16/24/32-bit, float 32, mixed to mono).
// Pure: works in the browser (lab recording) and in Node (fixtures, evaluation).

export function encodeWav(samples, sampleRate) {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(bytes.buffer);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i); };
  str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return bytes;
}

export function decodeWav(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('not a WAV file');
  let fmt = null, dataOff = -1, dataLen = 0;
  for (let o = 12; o + 8 <= bytes.length;) {
    const id = tag(o), size = v.getUint32(o + 4, true);
    if (id === 'fmt ') {
      let format = v.getUint16(o + 8, true);
      if (format === 0xfffe) format = v.getUint16(o + 32, true); // extensible: sub-format
      fmt = { format, channels: v.getUint16(o + 10, true), sampleRate: v.getUint32(o + 12, true), bits: v.getUint16(o + 22, true) };
    } else if (id === 'data') {
      dataOff = o + 8; dataLen = Math.min(size, bytes.length - dataOff);
    }
    o += 8 + size + (size & 1);
  }
  if (!fmt || dataOff < 0) throw new Error('WAV without fmt or data chunk');
  const { format, channels, bits } = fmt;
  const bps = bits / 8;
  const frames = Math.floor(dataLen / (bps * channels));
  const read = format === 3 && bits === 32 ? (o) => v.getFloat32(o, true)
    : format === 1 && bits === 16 ? (o) => v.getInt16(o, true) / 32768
    : format === 1 && bits === 24 ? (o) => (((bytes[o + 2] << 24) | (bytes[o + 1] << 16) | (bytes[o] << 8)) >> 8) / 8388608
    : format === 1 && bits === 32 ? (o) => v.getInt32(o, true) / 2147483648
    : null;
  if (!read) throw new Error(`unsupported WAV format ${format}, ${bits} bit`);
  const data = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let s = 0;
    for (let c = 0; c < channels; c++) s += read(dataOff + (i * channels + c) * bps);
    data[i] = s / channels;
  }
  return { sampleRate: fmt.sampleRate, data };
}

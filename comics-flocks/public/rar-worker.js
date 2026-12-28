// node-unrar-js 2.0.2 expects synchronous file operations. Keep them in this
// dedicated worker so the decoder can pause between pages without blocking UI.
import createModule from './unrar/unrar.js';
import { Extractor } from './unrar/Extractor.js';

const ready = fetch('./unrar/unrar.wasm').then(r => r.arrayBuffer()).then(wasmBinary => createModule({ wasmBinary }));

let module;
class RangeExtractor extends Extractor {
  handles = new Map();
  serial = 0;

  open(name) {
    const match = /\.part(\d+)\.rar$/i.exec(name);
    const old = /\.r(\d\d)$/i.exec(name);
    const part = match ? Number(match[1]) : old ? Number(old[1]) + 2 : 1;
    if (part > this.target.part) throw new Error('Unexpected CBR volume');
    const file = { part, pos: 0 };
    if (part === 1) Object.assign(file, this.first);
    else this.fill(file);
    this.handles.set(++this.serial, file);
    return this.serial;
  }

  fill(file) {
    const request = new XMLHttpRequest();
    request.open('GET', this.url + '&part=' + file.part, false);
    request.responseType = 'arraybuffer';
    const length = file.part === this.target.part && file.pos < this.target.end
      ? Math.min(262144, this.target.end - file.pos) : 262144;
    const start = this.base + file.pos;
    const count = this.base ? Math.min(length, file.size - file.pos) : length;
    if (count <= 0) throw new Error('Invalid CBR range');
    request.setRequestHeader('Range', 'bytes=' + start + '-' + (start + count - 1));
    request.send();
    const total = Number(request.getResponseHeader('Content-Range')?.split('/')[1]);
    if (this.base && total !== this.outerSize) throw new Error('Collection size changed');
    const size = this.base ? file.size : total;
    if (request.status !== 206 || !Number.isSafeInteger(size) || (file.size && size !== file.size) ||
        request.response.byteLength !== Math.min(length, size - file.pos) || !request.response.byteLength) {
      throw new Error('Cannot read CBR volume ' + file.part);
    }
    Object.assign(file, { size, start: file.pos, bytes: new Uint8Array(request.response) });
  }

  read(fd, ptr, length) {
    const file = this.handles.get(fd);
    let count = 0;
    // UnRAR can request a larger buffer than the current entry.
    if (file.part === this.target.part) length = Math.min(length, this.target.end - file.pos);
    while (count < length && file.pos < file.size) {
      if (file.pos < file.start || file.pos >= file.start + file.bytes.length) this.fill(file);
      const at = file.pos - file.start;
      const chunk = file.bytes.subarray(at, at + length - count);
      module.HEAPU8.set(chunk, ptr + count);
      file.pos += chunk.length;
      count += chunk.length;
    }
    return count;
  }

  create() {
    this.handles.set(++this.serial, { pos: 0, size: 0, output: true });
    return this.serial;
  }

  write(fd, ptr, length) {
    const file = this.handles.get(fd);
    if (!file.output || file.pos + length > this.limit) return false;
    if (this.output) this.output.set(module.HEAPU8.subarray(ptr, ptr + length), file.pos);
    file.pos += length;
    file.size = Math.max(file.size, file.pos);
    return true;
  }

  closeFile(fd) { this.handles.delete(fd); }
  tell(fd) { return this.handles.get(fd).pos; }
  seek(fd, offset, from) {
    const file = this.handles.get(fd);
    const pos = offset + (from === 'END' ? file.size : from === 'SET' ? 0 : file.pos);
    if (pos < 0 || pos > file.size) return false;
    file.pos = pos;
    return true;
  }

  page(index) {
    if (!this._archive || index < this.next) {
      if (this._archive) this.closeArc();
      this.handles.clear();
      this.openArc(false);
      this.next = 0;
    }
    while (this.next <= index) {
      const result = this.processNextFile(header => {
        if (header.flags.encrypted || header.unpSize > this.limit) throw new Error('Unsupported CBR entry');
        this.output = this.next === index ? new Uint8Array(header.unpSize) : null;
        return !this.output;
      });
      if (result === 'ERAR_END_ARCHIVE') throw new Error('Missing page');
      this.next++;
    }
    return this.output.buffer;
  }
}

let reader;
self.onmessage = async ({ data }) => {
  try { module = await ready; } catch (error) { self.postMessage({ id: data.id, error: error.message }); return; }
  if (data.url) {
    reader = module.extractor = new RangeExtractor(module);
    reader.url = data.url;
    reader.base = data.base || 0;
    reader.outerSize = data.outerSize;
    reader.first = { size: data.size, start: 0, bytes: data.head };
    reader.limit = data.limit;
    reader._filePath = data.old ? 'issue.rar' : 'issue.part1.rar';
    return;
  }
  try {
    reader.target = data;
    const bytes = reader.page(data.index);
    self.postMessage({ id: data.id, bytes }, [bytes]);
  } catch (error) {
    if (reader._archive) reader.closeArc();
    self.postMessage({ id: data.id, error: error.message });
  }
};

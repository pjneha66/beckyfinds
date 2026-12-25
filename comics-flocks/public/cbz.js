const sizes = { end: 22, central: 46, local: 30, maxPage: 32 * 1024 * 1024 };
const mimeTypes = new Map([
  ['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg'], ['png', 'image/png'],
  ['webp', 'image/webp'], ['gif', 'image/gif'], ['avif', 'image/avif'],
]);

function invalid() {
  return new Error('This file is not a supported CBZ or CBR archive.');
}

async function view(file, offset, size) {
  if (offset < 0 || size < 0 || offset + size > file.size) throw invalid();
  return new DataView(await (await file.slice(offset, offset + size)).arrayBuffer());
}

export async function openCbz(file) {
  const tailSize = Math.min(file.size, sizes.end + 65535);
  const footer = await view(file, file.size - tailSize, tailSize);
  let end = footer.byteLength - sizes.end;
  while (end >= 0 && (footer.getUint32(end, true) !== 0x06054b50 ||
      end + sizes.end + footer.getUint16(end + 20, true) !== footer.byteLength)) end--;
  if (end < 0 || footer.getUint32(end + 4, true) !== 0) throw invalid();

  const count = footer.getUint16(end + 10, true);
  const directorySize = footer.getUint32(end + 12, true);
  const directoryOffset = footer.getUint32(end + 16, true);
  if (count > 5000 || footer.getUint16(end + 8, true) !== count || directorySize > 8 * 1024 * 1024 ||
      directoryOffset + directorySize > file.size - tailSize + end) throw invalid();
  const directory = await view(file, directoryOffset, directorySize);
  const decoder = new TextDecoder();
  const entries = [];
  let position = 0;
  for (let i = 0; i < count; i++) {
    if (position + sizes.central > directory.byteLength || directory.getUint32(position, true) !== 0x02014b50) throw invalid();
    const nameLength = directory.getUint16(position + 28, true);
    const next = position + sizes.central + nameLength + directory.getUint16(position + 30, true) + directory.getUint16(position + 32, true);
    if (next > directory.byteLength) throw invalid();
    const name = decoder.decode(new Uint8Array(directory.buffer, position + sizes.central, nameLength));
    const type = mimeTypes.get(name.split('.').at(-1).toLowerCase());
    if (type && !name.startsWith('__MACOSX/') && !name.split('/').at(-1).startsWith('.')) {
      const flags = directory.getUint16(position + 8, true);
      const method = directory.getUint16(position + 10, true);
      const compressed = directory.getUint32(position + 20, true);
      const expanded = directory.getUint32(position + 24, true);
      const offset = directory.getUint32(position + 42, true);
      if ((flags & 1) || (method !== 0 && method !== 8) || compressed > sizes.maxPage || expanded > sizes.maxPage ||
          offset + sizes.local + compressed > directoryOffset || !expanded) throw invalid();
      entries.push({ name, type, method, compressed, expanded, offset });
    }
    position = next;
  }

  if (!entries.length) throw new Error('No comic images were found in this CBZ file.');
  const collator = new Intl.Collator(undefined, { numeric: true });
  entries.sort((a, b) => collator.compare(a.name, b.name));
  return {
    length: entries.length,
    async page(index) {
      const { type, method, compressed, expanded, offset } = entries[index];
      const header = await view(file, offset, sizes.local);
      if (header.getUint32(0, true) !== 0x04034b50 || header.getUint16(8, true) !== method) throw invalid();
      const start = offset + sizes.local + header.getUint16(26, true) + header.getUint16(28, true);
      if (start + compressed > directoryOffset || (method === 0 && compressed !== expanded)) throw invalid();
      const source = await file.slice(start, start + compressed, type);
      if (method === 0) return source;
      const stream = source.stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const reader = stream.getReader();
      const chunks = [];
      let length = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          length += value.byteLength;
          if (length > expanded) throw invalid();
          chunks.push(value);
        }
      } finally { await reader.cancel(); }
      if (length !== expanded) throw invalid();
      return new Blob(chunks, { type });
    },
  };
}

// RAR5 Quick Open stores copies of file headers near the end of the archive.
// Only use a complete index of independent entries. Other layouts use the sequential header scan.
async function indexedRar(file, signal, head) {
  if (!head[6]) return;
  let bytes = head, pos = 12;
  function vint() {
    let value = 0;
    for (let shift = 0; shift < 49 && pos < bytes.length; shift += 7) {
      const byte = bytes[pos++];
      value += (byte & 127) * 2 ** shift;
      if (byte < 128) return value;
    }
    throw invalid();
  }
  const mainEnd = vint() + pos;
  if (mainEnd > head.length || vint() !== 1 || !(vint() & 1)) return;
  const extra = vint();
  if (vint() & 5) return; // multi-volume or solid
  pos = mainEnd - extra;
  vint();
  if (vint() !== 1 || !(vint() & 1)) return;
  const offset = 8 + vint();
  if (offset <= mainEnd || offset >= file.size || file.size - offset > 8 * 1024 * 1024) return;
  bytes = new Uint8Array(await (await file.slice(offset, file.size)).arrayBuffer());
  pos = 4;
  const dataStart = vint() + pos;
  if (vint() !== 3 || vint() !== 6) return;
  const dataEnd = dataStart + vint();
  if (dataEnd > bytes.length || bytes.length - dataEnd > 64) return;
  pos = dataStart;
  let next = mainEnd;
  const pages = [];
  while (pos < dataEnd) {
    pos += 4;
    const end = vint() + pos;
    if (end > dataEnd || vint() !== 0 || offset - vint() !== next) return;
    const length = vint();
    const start = pos;
    if (start + length !== end) return;
    const entry = rarBlock(bytes.subarray(start, end), false);
    if (entry.length !== length || !entry.name) return;
    const { name, size, packed } = entry;
    if (mimeTypes.has(name.split('.').pop().toLowerCase()) &&
        !name.startsWith('__MACOSX/') && !name.split('/').pop().startsWith('.')) {
      if (!size || size > sizes.maxPage || !packed || packed + length > sizes.maxPage || pages.length >= 5000) return;
      pages.push({ name, offset: next, length: length + packed, header: bytes.subarray(start, end) });
    }
    next += length + packed;
    pos = end;
  }
  if (next !== offset || !pages.length) return;
  const collator = new Intl.Collator(undefined, { numeric: true });
  pages.sort((a, b) => collator.compare(a.name, b.name));
  return {
    length: pages.length,
    async page(index) {
      const entry = pages[index];
      const block = await file.slice(entry.offset, entry.offset + entry.length);
      const actual = new Uint8Array(await block.slice(0, entry.header.length).arrayBuffer());
      if (!entry.header.every((b, i) => actual[i] === b)) throw invalid();
      const single = new File([head.subarray(0, mainEnd), block, bytes.subarray(dataEnd)], 'page.cbr');
      return extractPage(single, signal);
    },
  };
}


// A RAR4 file block or a RAR5 block without Quick Open can be located
// from the preceding block's packed size, without fetching its contents.
function rarBlock(bytes, legacy) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  if (legacy) {
    const kind = bytes[2], flags = view.getUint16(3, true);
    const length = view.getUint16(5, true);
    if (length < 7) throw invalid();
    if (length > bytes.length) return { length };
    if (kind === 0x7b) return { done: true, more: flags & 1 };
    if (kind === 0x73 && flags & 0x80) throw invalid();
    if (kind === 0x73) return { length, packed: 0, sequential: flags & 9, old: !(flags & 16) };
    let packed = flags & 0x8000 ? view.getUint32(7, true) : 0;
    if (kind !== 0x74) return { length, packed };
    if (flags & 4) throw invalid();
    const start = flags & 0x100 ? 40 : 32;
    if (start === 40) packed += view.getUint32(32, true) * 2 ** 32;
    const end = start + view.getUint16(26, true);
    if (end > length) throw invalid();
    const name = new TextDecoder().decode(bytes.subarray(start, end)).split('\0')[0];
    return { name, length, packed, continuation: flags & 1, split: flags & 2, stored: bytes[25] === 0x30,
      size: view.getUint32(11, true) + (start === 40 ? view.getUint32(36, true) * 2 ** 32 : 0) };
  }
  let pos = 4;
  function vint() {
    let value = 0;
    for (let shift = 0; shift < 49 && pos < bytes.length; shift += 7) {
      const byte = bytes[pos++];
      value += (byte & 127) * 2 ** shift;
      if (byte < 128) return value;
    }
    throw invalid();
  }
  const length = vint() + pos;
  if (length > bytes.length) return { length };
  const kind = vint(), flags = vint();
  if (kind === 5) return { done: true, more: vint() & 1 };
  if (kind === 4) throw invalid();
  if (flags & 1) vint();
  const packed = flags & 2 ? vint() : 0;
  if (kind === 1) return { length, packed, sequential: vint() & 5 };
  if (kind !== 2) return { length, packed };
  const fileFlags = vint(), size = vint();
  vint();
  if (fileFlags & 2) pos += 4;
  if (fileFlags & 4) pos += 4;
  const compression = vint();
  vint();
  const end = vint() + pos;
  if (end > length) throw invalid();
  const name = new TextDecoder().decode(bytes.subarray(pos, end));
  return { name, length, packed, size, continuation: flags & 8, split: flags & 16, stored: !(compression & 0x380) };
}

function sequentialReader(file, head, old, signal) {
  const worker = new Worker(new URL('./rar-worker.js', import.meta.url), { type: 'module' });
  const pending = new Map();
  let serial = 0, failure;
  function stop(error) {
    failure = error;
    worker.terminate();
    for (const request of pending.values()) request.reject(error);
    pending.clear();
  }
  signal.addEventListener('abort', () => stop(signal.reason), { once: true });
  worker.onerror = () => stop(invalid());
  worker.onmessage = ({ data }) => {
    if (!data.id) return stop(new Error(data.error));
    const request = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) request.reject(new Error(data.error));
    else request.resolve(new Blob([data.bytes], { type: request.type }));
  };
  worker.postMessage({ url: file.url, size: file.size, head, old, limit: sizes.maxPage });
  return ({ index, type, part, end }) => new Promise((resolve, reject) => {
    if (failure) return reject(failure);
    const id = ++serial;
    pending.set(id, { resolve, reject, type });
    worker.postMessage({ id, index, part, end });
  });
}

async function streamRar(file, head, signal) {
  const legacy = head[6] === 0;
  const end = legacy ? new Uint8Array([0xc4,0x3d,0x7b,0,0x40,7,0])
    : new Uint8Array([0x1d,0x77,0x56,0x51,3,5,4,0]);
  let offset = legacy ? 7 : 8, main, sequential, index = -1, part = 1;
  const pages = [];
  async function readHeader(count) {
    if (offset + count <= head.length || head.length === file.size) return head.subarray(offset);
    const blob = await file.slice(offset, Math.min(file.size, offset + count));
    return new Uint8Array(await blob.arrayBuffer());
  }
  async function advance() {
    let partial;
    while (offset < file.size) {
      signal.throwIfAborted();
      let bytes = head.length - offset >= 12 ? head.subarray(offset) : await readHeader(512);
      let block = rarBlock(bytes, legacy);
      if (block.length > bytes.length) {
        if (block.length > 65536 || offset + block.length > file.size) throw invalid();
        bytes = await readHeader(block.length);
        block = rarBlock(bytes, legacy);
      }
      if (block.done) {
        if (!block.more) break;
        if (!sequential || ++part > 999) throw invalid();
        file = file.volume(part);
        head = new Uint8Array(await (await file.slice(0, 512)).arrayBuffer());
        if (head[6] !== (legacy ? 0 : 1) || new DataView(head.buffer).getUint32(0) !== 0x52617221) throw invalid();
        offset = legacy ? 7 : 8;
        continue;
      }
      const { name, length, packed, size, stored } = block;
      const start = offset;
      offset += length + packed;
      if (!Number.isSafeInteger(offset) || offset > file.size || offset <= start) throw invalid();
      if (!main) {
        if (block.sequential) sequential = sequentialReader(file, head, block.old, signal);
        main = new Blob([head.subarray(0, start), bytes.subarray(0, length)]);
        continue;
      }
      if (block.continuation) {
        if (!partial || block.split) continue;
        pages.push({ ...partial, part, end: offset });
        return true;
      }
      if (name) index++;
      const type = name && mimeTypes.get(name.split('.').pop().toLowerCase());
      if (!type || name.startsWith('__MACOSX/') || name.split('/').pop().startsWith('.')) continue;
      if (!size || !packed || size > sizes.maxPage || packed > sizes.maxPage || pages.length >= 5000) throw invalid();
      if (block.split) {
        partial = { index, type };
        continue;
      }
      pages.push({ index, part, start: start + length, end: offset, type, stored: stored && size === packed,
        header: bytes.slice(0, length) });
      return true;
    }
    return false;
  }
  if (!await advance()) throw invalid();
  return {
    get length() { return pages.length; }, advance,
    async page(index) {
      const entry = pages[index];
      if (sequential) return sequential(entry);
      const data = await file.slice(entry.start, entry.end, entry.type);
      if (entry.stored) return data;
      const single = new File([main, entry.header, data, end], 'page.cbr');
      return extractPage(single, signal);
    },
  };
}


export async function openComic(file, signal) {
  const first = await file.slice(0, Math.min(file.size ?? 512, 512));
  const head = new Uint8Array(await first.arrayBuffer());
  if (head.length < 7) throw invalid();
  if (new DataView(head.buffer).getUint32(0) !== 0x52617221) return openCbz(file);
  if (head[4] !== 26 || head[5] !== 7 || head[6] > 1 || (head[6] && head[7])) throw invalid();
  const indexed = await indexedRar(file, signal, head).catch(error => {
    if (signal?.aborted) throw error;
  });
  if (indexed) return indexed;
  if (file instanceof Blob) return decodeRar(file, signal);
  return streamRar(file, head, signal);
}

async function extractPage(file, signal) {
  const archive = await decodeRar(file, signal);
  try { return await archive.page(0); }
  finally { archive.close(); }
}

async function decodeRar(file, signal) {
  const { Archive } = await import('./libarchive/libarchive.js');
  signal?.throwIfAborted();
  const worker = new Worker(new URL('./libarchive/worker-bundle.js', import.meta.url), { type: 'module' });
  Archive.init({ getWorker: () => worker });
  let timer, fail;
  function close() {
    signal?.removeEventListener('abort', fail);
    worker.terminate();
  }
  try {
    const timeout = new Promise((_, reject) => {
      fail = () => reject(new Error('Could not open this CBR. Check that it is complete and unencrypted.'));
      worker.onerror = fail;
      timer = setTimeout(fail, 60000);
      signal?.addEventListener('abort', fail, { once: true });
    });
    const opening = Archive.open(file);
    Archive.init();
    const archive = await Promise.race([opening, timeout]);
    // Use the flat list so archive paths never become object properties.
    const files = await Promise.race([archive.client.listFiles(), timeout]);
    if (await Promise.race([archive.hasEncryptedData(), timeout])) throw new Error('Password-protected CBR files cannot be read here.');
    const pages = files.filter(entry => entry.type === 'FILE' && !entry.path.startsWith('__MACOSX/') &&
      !entry.fileName.startsWith('.') && mimeTypes.has(entry.fileName.split('.').pop().toLowerCase()));
    if (!pages.length || pages.length > 5000 || pages.some(p => p.size <= 0 || p.size > sizes.maxPage)) {
      throw new Error('This CBR has no readable pages or exceeds the reader limits.');
    }
    const collator = new Intl.Collator(undefined, { numeric: true });
    pages.sort((a, b) => collator.compare(a.path, b.path));
    return {
      length: pages.length, close,
      async page(index) {
        const entry = pages[index];
        const blob = await Promise.race([archive.extractSingleFile(entry.path), timeout]);
        return blob.slice(0, blob.size, mimeTypes.get(entry.fileName.split('.').pop().toLowerCase()));
      },
    };
  } catch (error) {
    close();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}


export async function openIssue(id, signal = new AbortController().signal) {
  const url = new URL('./api/issue?' + new URLSearchParams({ id }), location.href).href;
  return openComic(volume(1), signal);

  function volume(part) {
    let size, prefix;
    async function slice(start, end, type, attempt = 0) {
      if (prefix && end <= prefix.size) return prefix.slice(start, end, type);
      const response = await fetch(part === 1 ? url : url + '&part=' + part, { signal, headers: { Range: 'bytes=' + start + '-' + (end - 1) } });
      if (response.status >= 500 && attempt < 2) {
        await response.body?.cancel();
        await new Promise(resolve => setTimeout(resolve, 750 * (attempt + 1)));
        return slice(start, end, type, attempt + 1);
      }
      const total = Number(response.headers.get('Content-Range')?.split('/')[1]);
      if (!size && total < end) end = total;
      if (part > 1 && response.status !== 206) throw new Error('Missing CBR volume ' + part + '.');
      if (response.status !== 206 || !Number.isSafeInteger(total) || total < end || (size && size !== total)) {
        throw new Error('This listing has no streamable CBZ or CBR. Open the source listing or choose a local comic.');
      }
      size = total;
      const blob = await response.blob();
      if (blob.size !== end - start) throw invalid();
      if (!prefix) prefix = blob;
      return blob.slice(0, blob.size, type);
    }
    return { get size() { return size; }, slice, url, volume };
  }
}

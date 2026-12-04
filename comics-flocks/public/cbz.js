const sizes = { end: 22, central: 46, local: 30, maxPage: 32 * 1024 * 1024 };
const mimeTypes = new Map([
  ['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg'], ['png', 'image/png'],
  ['webp', 'image/webp'], ['gif', 'image/gif'], ['avif', 'image/avif'],
]);

function invalid() {
  return new Error('This file is not a supported CBZ archive.');
}

async function view(file, offset, size) {
  if (offset < 0 || size < 0 || offset + size > file.size) throw invalid();
  return new DataView(await file.slice(offset, offset + size).arrayBuffer());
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
      const source = file.slice(start, start + compressed, type);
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

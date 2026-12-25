import { createHash } from 'node:crypto';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME_BYTES = 1024 * 1024;

function encodeFrame(opcode, payloadBuf) {
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuf]);
}

/**
 * Upgrade an HTTP request into a lightweight RFC 6455 WebSocket connection.
 */
export function upgradeWebSocket(req, socket, head, { onMessage, onClose } = {}) {
  const key = req.headers['sec-websocket-key'];
  if (!key || typeof key !== 'string') {
    socket.destroy();
    return null;
  }
  const accept = createHash('sha1').update(key.trim() + WS_GUID).digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );
  socket.setNoDelay(true);

  let closed = false;
  let buffer = head?.length ? Buffer.from(head) : Buffer.alloc(0);
  let fragOpcode = 0;
  let fragChunks = [];
  let fragTotal = 0;

  function sendFrame(opcode, data = Buffer.alloc(0)) {
    if (closed || socket.destroyed) return;
    socket.write(encodeFrame(opcode, Buffer.isBuffer(data) ? data : Buffer.from(data)));
  }

  function close(code = 1000, reason = '') {
    if (closed) return;
    closed = true;
    const reasonBuf = Buffer.from(reason);
    const body = Buffer.allocUnsafe(2 + reasonBuf.length);
    body.writeUInt16BE(code, 0);
    reasonBuf.copy(body, 2);
    try {
      if (!socket.destroyed) socket.end(encodeFrame(0x8, body));
    } catch {
      socket.destroy();
    }
    onClose?.();
  }

  function pump() {
    while (!closed && buffer.length >= 2) {
      const b0 = buffer[0];
      const b1 = buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let length = b1 & 0x7f;
      let offset = 2;

      if (!masked) {
        close(1002, 'Client frames must be masked');
        return;
      }
      if (length === 126) {
        if (buffer.length < 4) return;
        length = buffer.readUInt16BE(2);
        offset = 4;
      } else if (length === 127) {
        if (buffer.length < 10) return;
        const bigLen = buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_FRAME_BYTES)) {
          close(1009, 'Frame too large');
          return;
        }
        length = Number(bigLen);
        offset = 10;
      }
      if (length > MAX_FRAME_BYTES) {
        close(1009, 'Frame too large');
        return;
      }
      const totalNeeded = offset + 4 + length;
      if (buffer.length < totalNeeded) return;

      const mask = buffer.subarray(offset, offset + 4);
      const payload = Buffer.from(buffer.subarray(offset + 4, totalNeeded));
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      buffer = buffer.subarray(totalNeeded);

      if (opcode === 0x8) {
        close(1000, 'Client closed');
        return;
      }
      if (opcode === 0x9) {
        sendFrame(0xA, payload);
        continue;
      }
      if (opcode === 0xA) continue;

      if (opcode !== 0x0) {
        fragOpcode = opcode;
        fragChunks = [payload];
        fragTotal = payload.length;
      } else {
        if (!fragOpcode) {
          close(1002, 'Unexpected continuation frame');
          return;
        }
        fragTotal += payload.length;
        if (fragTotal > MAX_FRAME_BYTES) {
          close(1009, 'Message too large');
          return;
        }
        fragChunks.push(payload);
      }

      if (fin) {
        const message = Buffer.concat(fragChunks);
        const type = fragOpcode;
        fragOpcode = 0;
        fragChunks = [];
        fragTotal = 0;
        if (type === 0x1) onMessage?.(message.toString('utf8'));
      }
    }
  }

  socket.on('data', chunk => {
    buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk;
    pump();
  });
  socket.on('error', () => close(1011, 'Socket error'));
  socket.on('close', () => {
    if (!closed) {
      closed = true;
      onClose?.();
    }
  });

  if (buffer.length) pump();

  return {
    sendText(text) {
      sendFrame(0x1, Buffer.from(text, 'utf8'));
    },
    ping() {
      sendFrame(0x9);
    },
    close,
  };
}

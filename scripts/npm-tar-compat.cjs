// npm 12.2.3 still uses node-tar 7's stream API. Adapt its callers to
// node-tar 8 until npm bundles it. Keep all parsing and file I/O in tar.
const { EventEmitter } = require("node:events");
const { PassThrough, Readable, Writable } = require("node:stream");
const { buffer } = require("node:stream/consumers");
const tar = require("tar-v8");

function extract(options) {
  if (options.file) return tar.extract(options);
  const input = new PassThrough();
  const done = tar.extract({ ...options, input });
  const sink = new Writable({
    write(chunk, encoding, callback) { input.write(chunk, encoding, callback); },
    final(callback) {
      input.end();
      done.then(() => callback(), callback);
    },
    destroy(error, callback) {
      input.destroy();
      callback(error);
    }
  });
  done.catch(error => sink.destroy(error));
  // pacote waits for 'end' before considering an installation complete.
  sink.once("finish", () => sink.emit("end"));
  return sink;
}

function create(options, files) {
  const stream = Readable.fromWeb(tar.create(options, files));
  stream.concat = () => buffer(stream);
  return stream;
}

// npm pack, stage and diff pass a complete buffer and expect synchronous
// enumeration. Only read entry bodies for consumers that request them.
function list({ onentry, filter }) {
  const stream = new EventEmitter();
  stream.end = input => {
    for (const entry of tar.entriesSync(input)) {
      const events = new EventEmitter();
      entry.concat = () => Buffer.from(entry.bytes());
      entry.on = events.on.bind(events);
      entry.resume = () => {};
      if (filter && !filter(entry.path, entry)) continue;
      onentry?.(entry);
      if (events.listenerCount("data")) events.emit("data", entry.concat());
      events.emit("end");
    }
  };
  return stream;
}

module.exports = { x: extract, extract, c: create, create, t: list, list };

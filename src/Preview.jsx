import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus, FileCode2 } from "lucide-react";

const mimeTypes = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  avif: "image/avif",
  ico: "image/x-icon",
  svg: "image/svg+xml",
  tif: "image/tiff",
  tiff: "image/tiff",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac",
  opus: "audio/opus",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  ogv: "video/ogg",
  mkv: "video/x-matroska",
};

function formatBytes(size) {
  if (size < 1024) return size + " B";
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + " KiB";
  return (size / (1024 * 1024)).toFixed(2) + " MiB";
}

function buildHexLines(bytes, baseOffset = 0, limit = 16384) {
  const view = bytes.subarray(0, Math.min(bytes.length, limit));
  const lines = [];
  for (let i = 0; i < view.length; i += 16) {
    const addr = (baseOffset + i).toString(16).padStart(8, "0");
    let left = "";
    let right = "";
    let ascii = "";
    for (let j = 0; j < 16; j++) {
      if (i + j < view.length) {
        const b = view[i + j];
        const hex = b.toString(16).padStart(2, "0");
        if (j < 8) left += hex + " ";
        else right += hex + " ";
        ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : ".";
      } else {
        if (j < 8) left += "   ";
        else right += "   ";
        ascii += " ";
      }
    }
    lines.push({ addr, left: left.trimEnd(), right: right.trimEnd(), ascii });
  }
  return lines;
}

function extractStrings(bytes, minLen = 4) {
  const out = [];
  let current = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b >= 32 && b <= 126) {
      current += String.fromCharCode(b);
    } else if (b === 9 && current.length) {
      current += "\t";
    } else {
      if (current.length >= minLen) out.push(current);
      current = "";
    }
  }
  if (current.length >= minLen) out.push(current);
  return out;
}

function BinaryPreview({ doc, loadSlice }) {
  const [view, setView] = useState("hex");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bytes = useMemo(() => new Uint8Array(doc.bytes || []), [doc.bytes]);
  const offset = doc.offset || 0;
  const size = doc.size ?? bytes.length;
  const chunkSize = 65536;
  const hexLines = useMemo(
    () => (view === "hex" ? buildHexLines(bytes, offset, chunkSize) : []),
    [view, bytes, offset],
  );
  const lossyText = useMemo(
    () =>
      view === "text"
        ? new TextDecoder("utf-8", { fatal: false }).decode(bytes)
        : "",
    [view, bytes],
  );
  const latin1Text = useMemo(
    () =>
      view === "latin1"
        ? new TextDecoder("windows-1252", { fatal: false }).decode(bytes)
        : "",
    [view, bytes],
  );
  const strings = useMemo(
    () => (view === "strings" ? extractStrings(bytes, 4) : []),
    [view, bytes],
  );

  async function jump(nextOffset) {
    if (!loadSlice || busy) return;
    setBusy(true);
    setError("");
    try {
      await loadSlice(nextOffset, chunkSize);
    } catch (err) {
      setError(err.message || String(err));
    } finally {
      setBusy(false);
    }
  }

  const ext = (doc.name.split(".").pop() || "").toUpperCase();
  const end = offset + bytes.length;
  return (
    <div className="binaryViewer">
      <header className="reader binaryBar">
        <FileCode2 size={14} />
        <span className="binaryBadge">{ext || "BIN"}</span>
        <span className="binaryMeta">
          {formatBytes(size)} · {offset.toLocaleString()}–{end.toLocaleString()}
          {doc.reason ? " · " + doc.reason : ""}
        </span>
        <i />
        <div className="binaryTabs">
          {[
            ["hex", "Hex"],
            ["text", "UTF-8"],
            ["latin1", "Latin-1"],
            ["strings", "Strings"],
          ].map(([id, label]) => (
            <button
              key={id}
              className={view === id ? "active" : ""}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {size > chunkSize && loadSlice && (
          <div className="binaryPager">
            <button
              aria-label="Previous chunk"
              disabled={busy || offset <= 0}
              onClick={() => jump(Math.max(0, offset - chunkSize))}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              aria-label="Next chunk"
              disabled={busy || end >= size}
              onClick={() => jump(offset + chunkSize)}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </header>
      <div className="binaryBody scroll">
        {error && <p role="alert">{error}</p>}
        {view === "hex" && (
          <div className="hexGrid">
            <div className="hexRow hexHead">
              <span className="hexAddr">Offset</span>
              <span className="hexBytes">00 01 02 03 04 05 06 07</span>
              <span className="hexBytes">08 09 0A 0B 0C 0D 0E 0F</span>
              <span className="hexAscii">ASCII</span>
            </div>
            {hexLines.map((row) => (
              <div className="hexRow" key={row.addr}>
                <span className="hexAddr">{row.addr}</span>
                <span className="hexBytes">{row.left}</span>
                <span className="hexBytes">{row.right}</span>
                <span className="hexAscii">{row.ascii}</span>
              </div>
            ))}
            {!hexLines.length && <p className="caption">Empty file (0 bytes)</p>}
          </div>
        )}
        {view === "text" && <pre className="binaryText">{lossyText}</pre>}
        {view === "latin1" && <pre className="binaryText">{latin1Text}</pre>}
        {view === "strings" && (
          <pre className="binaryText">
            {strings.length
              ? strings.join("\n")
              : "No printable ASCII strings (4+ chars) in this slice."}
          </pre>
        )}
      </div>
    </div>
  );
}

export function Preview({ doc, loadSlice }) {
  if (doc.kind === "binary")
    return <BinaryPreview doc={doc} loadSlice={loadSlice} />;
  const [pdf, setPDF] = useState(null),
    [page, go] = useState(1),
    [zoom, setZoom] = useState(1);
  const [error, fail] = useState(""),
    [src, setSrc] = useState(""),
    canvas = useRef(null),
    area = useRef(null);
  const [width, resize] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize(entry.contentRect.width),
    );
    if (area.current) observer.observe(area.current);
    let task,
      closed = false,
      url;
    async function open() {
      const ext = doc.name.split(".").pop().toLowerCase();
      const type = mimeTypes[ext] || "";
      if (doc.kind === "image" || doc.kind === "audio" || doc.kind === "video") {
        url = URL.createObjectURL(new Blob([doc.bytes], type ? { type } : undefined));
        setSrc(url);
        return;
      }
      const [lib, worker] = await Promise.all([
        import("pdfjs-dist"),
        import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
      ]);
      if (closed) return;
      lib.GlobalWorkerOptions.workerSrc = worker.default;
      task = lib.getDocument({
        data: new Uint8Array(doc.bytes),
        isEvalSupported: false,
        useWasm: false,
      });
      const file = await task.promise;
      if (!closed) setPDF(file);
    }
    open().catch((e) => {
      if (!closed) fail(e.message);
    });
    return () => {
      closed = true;
      observer.disconnect();
      task?.destroy();
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc]);
  useEffect(() => {
    if (!pdf || !width) return;
    let stopped = false,
      render;
    async function draw() {
      const p = await pdf.getPage(page);
      if (stopped) return;
      const size = p.getViewport({ scale: 1 });
      const scale = Math.min(
        ((width - 48) * zoom) / size.width,
        4096 / Math.max(size.width, size.height),
      );
      const viewport = p.getViewport({
        scale: Math.min(
          scale * devicePixelRatio,
          5000 / Math.max(size.width, size.height),
        ),
      });
      const el = canvas.current;
      el.width = viewport.width;
      el.height = viewport.height;
      el.style.width = size.width * scale + "px";
      render = p.render({ canvasContext: el.getContext("2d"), viewport });
      await render.promise;
      if (!stopped) area.current.scrollTop = 0;
    }
    draw().catch((e) => {
      if (!stopped) fail(e.message);
    });
    return () => {
      stopped = true;
      render?.cancel();
    };
  }, [pdf, page, zoom, width]);
  if (doc.kind === "audio" || doc.kind === "video") {
    return (
      <>
        <header className="reader">
          <span className="binaryMeta">
            {doc.kind.toUpperCase()} · {formatBytes(doc.bytes.byteLength || doc.bytes.length || 0)}
          </span>
        </header>
        <div className="paper mediaPreview scroll" ref={area}>
          {error ? (
            <p role="alert">Cannot play this file. {error}</p>
          ) : src ? (
            doc.kind === "audio" ? (
              <audio controls src={src} onError={() => fail("Unsupported or damaged audio.")} />
            ) : (
              <video
                controls
                src={src}
                style={{ maxWidth: "100%", maxHeight: "75vh" }}
                onError={() => fail("Unsupported or damaged video.")}
              />
            )
          ) : (
            "Opening media…"
          )}
        </div>
      </>
    );
  }
  return (
    <>
      <header className="reader">
        {pdf && (
          <>
            <button
              aria-label="Previous page"
              disabled={page === 1}
              onClick={() => go(page - 1)}
            >
              <ChevronLeft size={15} />
            </button>
            {page} / {pdf.numPages}
            <button
              aria-label="Next page"
              disabled={page === pdf.numPages}
              onClick={() => go(page + 1)}
            >
              <ChevronRight size={15} />
            </button>
          </>
        )}
        <button
          aria-label="Zoom out"
          disabled={zoom <= 0.25}
          onClick={() => setZoom(zoom - 0.25)}
        >
          <Minus size={14} />
        </button>
        <button onClick={() => setZoom(1)}>
          {zoom === 1 ? "Fit width" : Math.round(zoom * 100) + "%"}
        </button>
        <button
          aria-label="Zoom in"
          disabled={zoom >= 3}
          onClick={() => setZoom(zoom + 0.25)}
        >
          <Plus size={14} />
        </button>
      </header>
      <div className="paper scroll" ref={area}>
        {error ? (
          <p role="alert">Cannot preview this file. {error}</p>
        ) : src ? (
          <img
            src={src}
            alt={doc.name}
            style={{ width: (width - 48) * zoom }}
            onError={() => fail("Unsupported or damaged image.")}
          />
        ) : pdf ? (
          <canvas ref={canvas} aria-label={"Page " + page} />
        ) : (
          "Opening document…"
        )}
      </div>
    </>
  );
}

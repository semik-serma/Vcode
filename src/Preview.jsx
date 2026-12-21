import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";

export function Preview({ doc }) {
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
    observer.observe(area.current);
    let task,
      closed = false,
      url;
    async function open() {
      if (doc.kind === "image") {
        url = URL.createObjectURL(new Blob([doc.bytes]));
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

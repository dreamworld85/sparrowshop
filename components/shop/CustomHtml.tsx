"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Shows the HTML written in Admin → Product → Custom HTML block.
 * It runs inside a sandboxed frame: its styles can't break the shop page and
 * scripts in it don't run. The frame grows to fit what's inside.
 */
export default function CustomHtml({ html, title = "More about this product" }: { html: string; title?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let observer: ResizeObserver | undefined;
    const fit = () => {
      const doc = el.contentDocument;
      if (!doc?.body) return;
      setHeight(Math.ceil(Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight)));
      observer?.disconnect();
      observer = new ResizeObserver(() => setHeight(Math.ceil(doc.documentElement.scrollHeight)));
      observer.observe(doc.body);
      // late-loading pictures change the height too
      doc.querySelectorAll("img").forEach((img) => img.addEventListener("load", () => setHeight(Math.ceil(doc.documentElement.scrollHeight))));
    };
    el.addEventListener("load", fit);
    fit();
    return () => {
      el.removeEventListener("load", fit);
      observer?.disconnect();
    };
  }, [html]);

  const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank">
<style>html,body{margin:0;padding:0}body{font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1f2937;line-height:1.55;overflow:hidden}img,video{max-width:100%;height:auto}*{box-sizing:border-box}</style>
</head><body>${html}</body></html>`;

  return (
    <iframe
      ref={frame}
      title={title}
      srcDoc={doc}
      // no allow-scripts: the block can't run code. allow-same-origin only lets this page measure its height.
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      loading="lazy"
      className="block w-full border-0"
      style={{ height: height || 200 }}
    />
  );
}

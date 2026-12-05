"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";

const THEMES = [
  { id: "ivory", name: "Warm Ivory", bg: "#FFF9F0", fg: "#292524", accent: "#B89A60" },
  { id: "blue", name: "Heavenly Blue", bg: "#243B53", fg: "#FFF9F0", accent: "#B89A60" },
  { id: "wine", name: "Wine Red", bg: "#722F37", fg: "#FFF9F0", accent: "#F1E8DA" },
];

export default function ShareStudioPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [verseText, setVerseText] = useState(
    "For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life."
  );
  const [reference, setReference] = useState("John 3:16 (WEB)");
  const [cardTheme, setCardTheme] = useState(THEMES[1]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = cardTheme.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = cardTheme.accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(48, 48, w - 96, h - 96);

    ctx.fillStyle = cardTheme.fg;
    ctx.font = "italic 42px Georgia, serif";
    ctx.textAlign = "center";

    const words = verseText.split(/\s+/);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > w - 220) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    const startY = h / 2 - (lines.length * 56) / 2;
    lines.forEach((line, i) => {
      ctx.fillText(line, w / 2, startY + i * 56);
    });

    ctx.fillStyle = cardTheme.accent;
    ctx.font = "600 30px system-ui, sans-serif";
    ctx.fillText(reference, w / 2, startY + lines.length * 56 + 64);

    ctx.font = "500 22px system-ui, sans-serif";
    ctx.fillText("GracePath • Walk by Faith. Live by Grace.", w / 2, h - 90);
  }, [verseText, reference, cardTheme]);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "gracepath-verse-card.png";
    a.click();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Verse Sharing Studio</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Create 1080×1080 scripture image cards locally and download as PNG.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 items-start">
        <div
          className="rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <label className="block text-sm">
            <span className="font-medium block mb-1">Verse Text</span>
            <textarea
              rows={4}
              value={verseText}
              onChange={(e) => setVerseText(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium block mb-1">Reference &amp; Edition</span>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm min-h-[44px]"
              style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
            />
          </label>
          <div className="flex gap-2 flex-wrap">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCardTheme(t)}
                className="px-3 py-2 rounded-xl border text-xs font-medium min-h-[40px]"
                style={{
                  backgroundColor: t.bg,
                  color: t.fg,
                  borderColor: cardTheme.id === t.id ? t.accent : "var(--gp-border)",
                }}
              >
                {t.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={downloadPng}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
            style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
          >
            <Download className="w-4 h-4" /> Download 1080×1080 PNG
          </button>
        </div>

        <canvas
          ref={canvasRef}
          width={1080}
          height={1080}
          className="w-full max-w-md rounded-2xl border mx-auto"
          style={{ borderColor: "var(--gp-border)" }}
        />
      </div>
    </div>
  );
}

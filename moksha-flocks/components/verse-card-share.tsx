"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

export function VerseCardShare({
  title,
  sanskrit,
  translation,
  compact = false,
}: {
  title: string;
  sanskrit: string;
  translation: string;
  compact?: boolean;
}) {
  const [status, setStatus] = useState("");

  async function shareOrDownload() {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
      grad.addColorStop(0, "#6E1414");
      grad.addColorStop(0.55, "#4A0D0D");
      grad.addColorStop(1, "#2A0707");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1080);

      // Gold inner frame
      ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, 984, 984);

      ctx.fillStyle = "#FBBF24";
      ctx.font = "bold 30px sans-serif";
      ctx.fillText("MOKSHA FLOCKS · DAILY SHLOKA", 96, 128);

      ctx.fillStyle = "#FFF8ED";
      ctx.font = "bold 44px serif";
      ctx.fillText(title, 96, 200);

      // Wrap Sanskrit
      ctx.fillStyle = "#FDE68A";
      ctx.font = "42px serif";
      let y = 310;
      for (const rawLine of sanskrit.split("\n")) {
        ctx.fillText(rawLine.trim(), 96, y);
        y += 66;
      }

      // Wrap translation
      ctx.fillStyle = "#FFF8ED";
      ctx.font = "32px Georgia, serif";
      y += 40;
      const words = translation.split(" ");
      let line = "";
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > 880) {
          ctx.fillText(line, 96, y);
          y += 48;
          line = word;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, 96, y);

      ctx.fillStyle = "rgba(255, 248, 237, 0.7)";
      ctx.font = "24px sans-serif";
      ctx.fillText("Ancient Wisdom. Eternal Peace.", 96, 980);

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) return;

      const file = new File([blob], "moksha-shloka.png", { type: "image/png" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title, text: `${sanskrit}\n\n${translation}`, files: [file] });
        setStatus("Shared.");
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "moksha-shloka.png";
        a.click();
        URL.revokeObjectURL(url);
        setStatus("Saved PNG card.");
      }
    } catch {
      setStatus("Could not share card.");
    }
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={shareOrDownload}
        aria-label="Share Verse Card"
        className="flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-1 text-[11px] font-medium text-foreground transition-all hover:border-saffron/60 hover:bg-saffron/5 active:scale-95"
      >
        <Share2 size={16} />
        <span>{status ? "Done" : "Share"}</span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={shareOrDownload} className="btn-outline min-h-12 px-3 text-xs">
        <Share2 size={15} /> Share Verse Card
      </button>
      {status && <span className="text-xs text-muted">{status}</span>}
    </div>
  );
}

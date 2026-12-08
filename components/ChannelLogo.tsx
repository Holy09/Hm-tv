"use client";

import { useState } from "react";
import { Tv } from "lucide-react";

export function ChannelLogo({ src, name, className }: { src: string | null; name: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  const initials = name.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <div className={`logo ${className ?? ""}`}>
      {src && !broken ? (
        <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        <span className="initials">{initials || <Tv size={20} />}</span>
      )}
    </div>
  );
}

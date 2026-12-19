"use client";

import Image from "next/image";
import { useState } from "react";
import { MediaSlate } from "@/components/ui/MediaSlate";

export function TakeThumb({ thumbnailUrl, videoUrl, alt, sizes }: { thumbnailUrl: string; videoUrl: string; alt: string; sizes: string }) {
  const [stage, setStage] = useState<"image" | "video" | "slate">(thumbnailUrl ? "image" : videoUrl ? "video" : "slate");
  if (stage === "image") {
    return <Image src={thumbnailUrl} alt={alt} fill sizes={sizes} className="object-cover" onError={() => setStage(videoUrl ? "video" : "slate")} />;
  }
  if (stage === "video") {
    return (
      <video
        src={`${videoUrl}#t=1.5`}
        muted
        playsInline
        preload="metadata"
        aria-label={alt}
        onError={() => setStage("slate")}
        className="absolute inset-0 size-full object-cover"
      />
    );
  }
  return <MediaSlate title="Frame pending" compact />;
}

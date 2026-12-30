"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { stillMotion } from "./client";
/** A silent looping clip with its own pause button. It stays still for people who ask for less movement. */
export function Clip({ name }: { name: string }) {
  const v = useRef<HTMLVideoElement>(null), [on, setOn] = useState(true);
  useEffect(() => { const e = v.current; if (!e) return; e.muted = true; if (stillMotion()) { setOn(false); e.pause(); } else e.play().catch(() => setOn(false)); }, []);
  return <><video ref={v} muted loop playsInline poster={`/video/${name}-m.jpg`} preload="metadata" disablePictureInPicture tabIndex={-1} aria-hidden="true"><source src={`/video/${name}-m.mp4`} type="video/mp4" /></video><button className="clip-ctl" aria-label={on ? "Pause the video" : "Play the video"} onClick={() => { const e = v.current!; if (on) e.pause(); else e.play().catch(() => {}); setOn(!on); }}>{on ? <Pause /> : <Play />}</button></>;
}

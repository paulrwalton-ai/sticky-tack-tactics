import { useRef, useState } from "react";

/** Tap to start, tap again to stop. Resolves base64 audio + mime. */
export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const resolver = useRef<((v: { audio: string; mime: string } | null) => void) | null>(null);

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mr = new MediaRecorder(stream);
    chunks.current = [];
    mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    mr.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks.current, { type: mr.mimeType || "audio/webm" });
      setRecording(false);
      if (!blob.size) return resolver.current?.(null);
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      resolver.current?.({ audio: btoa(bin), mime: blob.type });
    };
    rec.current = mr;
    mr.start();
    setRecording(true);
  }

  function stop(): Promise<{ audio: string; mime: string } | null> {
    return new Promise((res) => {
      resolver.current = res;
      rec.current?.stop();
    });
  }

  return { recording, start, stop };
}

export function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-AU";
  window.speechSynthesis.speak(u);
}

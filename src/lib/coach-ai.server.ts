const GATEWAY = "https://ai.gateway.lovable.dev";

function apiKey() {
  const k = process.env["LOVABLE_API_KEY"];
  if (!k) throw new Error("AI is not configured");
  return k;
}

function friendly(status: number) {
  if (status === 402) return "AI credits have run out. Add credits in Settings → Plans & credits.";
  if (status === 429) return "The assistant is busy — try again in a moment.";
  if (status === 403) return "The assistant isn't available for this workspace right now.";
  return `Assistant error (${status})`;
}

/** Streams a Responses call and returns the final text. */
export async function respond(input: unknown[], format?: Record<string, unknown>): Promise<string> {
  const res = await fetch(`${GATEWAY}/v1/responses`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey(), "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify({
      model: "openai/gpt-6-astra",
      input,
      stream: true,
      store: false,
      reasoning: { effort: "low", summary: "auto" },
      include: ["reasoning.encrypted_content"],
      ...(format ? { text: { format } } : {}),
    }),
  });
  if (!res.ok || !res.body) {
    console.error("responses failed", res.status, await res.text().catch(() => ""));
    throw new Error(friendly(res.status));
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const ev = JSON.parse(payload);
        if (ev.type === "response.output_text.delta") out += ev.delta ?? "";
        if (ev.type === "response.failed" || ev.type === "error") throw new Error("The assistant couldn't answer that.");
      } catch (e) {
        if (e instanceof Error && e.message.startsWith("The assistant")) throw e;
      }
    }
  }
  return out;
}

export async function transcribeAudio(base64: string, mime: string): Promise<string> {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  if (!bytes.length || bytes.length > 20 * 1024 * 1024) throw new Error("Recording is empty or too long");
  const ext = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : mime.includes("wav") ? "wav" : "webm";
  const form = new FormData();
  form.append("model", "openai/gpt-transcribe");
  form.append("file", new File([bytes], `note.${ext}`, { type: mime.split(";")[0] || "audio/webm" }));
  form.append("response_format", "json");
  const res = await fetch(`${GATEWAY}/v1/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}` },
    body: form,
  });
  if (!res.ok) {
    console.error("transcribe failed", res.status, await res.text().catch(() => ""));
    throw new Error(friendly(res.status));
  }
  const j = await res.json();
  return (j.text ?? "").trim();
}

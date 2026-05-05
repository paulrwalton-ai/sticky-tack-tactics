import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Mic, MicOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { FIELD_POSITIONS } from "@/lib/positions";

export interface VoicePlayerCtx {
  player_id: string;
  name: string;
  jumper_number: number;
  location: string;
  position_key: string | null;
}

export type VoiceAction =
  | { type: "add_stat"; player_id: string; stat: string; delta?: number }
  | { type: "move_player"; player_id: string; position: string };

interface Props {
  players: VoicePlayerCtx[];
  onActions: (actions: VoiceAction[]) => Promise<void> | void;
  /** Restrict allowed action types (e.g. only "add_stat" in stats portal). */
  allow?: Array<VoiceAction["type"]>;
}

// Web Speech API typing shim
type SR = any;

export function VoiceCommandButton({ players, onActions, allow }: Props) {
  const [listening, setListening] = useState(false);
  const [working, setWorking] = useState(false);
  const recRef = useRef<SR | null>(null);

  const supported =
    typeof window !== "undefined" &&
    !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const handleTranscript = useCallback(
    async (text: string) => {
      setWorking(true);
      try {
        const { data, error } = await supabase.functions.invoke("voice-command", {
          body: {
            transcript: text,
            players,
            positions: FIELD_POSITIONS.map((p) => ({
              key: p.key,
              label: p.label,
              short: p.short,
            })),
          },
        });
        if (error) throw error;
        const actions = (data?.actions ?? []) as VoiceAction[];
        const filtered = allow ? actions.filter((a) => allow.includes(a.type)) : actions;
        if (!filtered.length) {
          toast.error(data?.error || `Couldn't parse: "${text}"`);
        } else {
          await onActions(filtered);
          toast.success(`Voice: ${filtered.length} action${filtered.length > 1 ? "s" : ""} applied`);
        }
      } catch (e: any) {
        toast.error(e.message ?? "Voice command failed");
      } finally {
        setWorking(false);
      }
    },
    [players, onActions, allow],
  );

  const start = useCallback(() => {
    if (!supported) {
      toast.error("Voice not supported on this browser");
      return;
    }
    const Ctor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec: SR = new Ctor();
    rec.lang = "en-AU";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    rec.onresult = (e: any) => {
      const text = e.results[0][0].transcript as string;
      toast.message("Heard", { description: text });
      handleTranscript(text);
    };
    rec.onerror = (e: any) => {
      toast.error(`Mic error: ${e.error ?? "unknown"}`);
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }, [supported, handleTranscript]);

  const stop = useCallback(() => {
    recRef.current?.stop?.();
    setListening(false);
  }, []);

  useEffect(() => () => recRef.current?.abort?.(), []);

  if (!supported) return null;

  return (
    <Button
      type="button"
      size="sm"
      variant={listening ? "destructive" : "secondary"}
      onClick={listening ? stop : start}
      disabled={working}
    >
      {working ? (
        <Loader2 className="mr-1 h-4 w-4 animate-spin" />
      ) : listening ? (
        <MicOff className="mr-1 h-4 w-4" />
      ) : (
        <Mic className="mr-1 h-4 w-4" />
      )}
      {working ? "Thinking…" : listening ? "Listening" : "Voice"}
    </Button>
  );
}

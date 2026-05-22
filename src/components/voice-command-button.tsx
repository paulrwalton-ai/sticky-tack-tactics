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
  | { type: "move_player"; player_id: string; position: string }
  | { type: "swap_players"; player_id: string; other_player_id: string };

interface Props {
  players: VoicePlayerCtx[];
  onActions: (actions: VoiceAction[]) => Promise<void> | void;
  /** Restrict allowed action types (e.g. only "add_stat" in stats portal). */
  allow?: Array<VoiceAction["type"]>;
}

// Web Speech API typing shim
type SR = any;

export function VoiceCommandButton({ players, onActions, allow }: Props) {
  const [tapListening, setTapListening] = useState(false);
  const [holdListening, setHoldListening] = useState(false);
  const [working, setWorking] = useState(false);
  const tapRecRef = useRef<SR | null>(null);
  const holdRecRef = useRef<SR | null>(null);
  const playersRef = useRef(players);
  playersRef.current = players;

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
            players: playersRef.current,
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
    [onActions, allow],
  );

  const startTap = useCallback(() => {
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
      setTapListening(false);
    };
    rec.onend = () => setTapListening(false);
    tapRecRef.current = rec;
    setTapListening(true);
    rec.start();
  }, [supported, handleTranscript]);

  const stopTap = useCallback(() => {
    tapRecRef.current?.stop?.();
    setTapListening(false);
  }, []);

  const startHold = useCallback(() => {
    if (!supported) {
      toast.error("Voice not supported on this browser");
      return;
    }
    if (tapListening) stopTap();
    const Ctor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec: SR = new Ctor();
    rec.lang = "en-AU";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = true;
    rec.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          const text = res[0].transcript as string;
          if (text.trim()) {
            toast.message("Heard", { description: text });
            handleTranscript(text);
          }
        }
      }
    };
    rec.onerror = (e: any) => {
      if (e.error !== "no-speech" && e.error !== "aborted") {
        toast.error(`Mic error: ${e.error ?? "unknown"}`);
      }
    };
    rec.onend = () => {
      // If user is still holding, restart automatically
      if (holdRecRef.current === rec) {
        try {
          rec.start();
        } catch {
          // ignore – race on stop
        }
      }
    };
    holdRecRef.current = rec;
    setHoldListening(true);
    try {
      rec.start();
    } catch (err: any) {
      toast.error(err.message ?? "Could not start mic");
      holdRecRef.current = null;
      setHoldListening(false);
    }
  }, [supported, handleTranscript, tapListening, stopTap]);

  const stopHold = useCallback(() => {
    const rec = holdRecRef.current;
    holdRecRef.current = null;
    setHoldListening(false);
    try {
      rec?.stop?.();
    } catch {
      // ignore
    }
  }, []);

  const toggleHold = useCallback(() => {
    if (holdListening) {
      stopHold();
    } else {
      if (tapListening) stopTap();
      startHold();
    }
  }, [holdListening, tapListening, stopHold, stopTap, startHold]);

  useEffect(
    () => () => {
      tapRecRef.current?.abort?.();
      holdRecRef.current = null;
      // best-effort cleanup
    },
    [],
  );

  if (!supported) return null;

  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        size="sm"
        variant={tapListening ? "destructive" : "secondary"}
        onClick={tapListening ? stopTap : startTap}
        disabled={working || holdListening}
      >
        {working ? (
          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
        ) : tapListening ? (
          <MicOff className="mr-1 h-4 w-4" />
        ) : (
          <Mic className="mr-1 h-4 w-4" />
        )}
        {working ? "…" : tapListening ? "Stop" : "Voice"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant={holdListening ? "destructive" : "outline"}
        disabled={tapListening}
        title="Toggle mic to stay open for multiple commands"
        onClick={toggleHold}
      >
        <Mic className="mr-1 h-4 w-4" />
        {holdListening ? "Stop" : "Multi"}
      </Button>
    </div>
  );
}

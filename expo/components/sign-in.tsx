import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { lovable, NativeSignInError } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { readable } from "@/lib/layout";
import { signIn } from "@/lib/supabase-auth";
import { useAppColorScheme } from "@/lib/theme";

/** Where the emailed reset link lands: the website's reset page, which sends people back to sign in. */
const RESET_URL = "https://aus.benchd.elitesportingtechnology.com.au/reset-password";

const googleLogo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>`;

// Google's own button themes; these are brand colors, not the app's palette.
const googleTheme = {
  light: { backgroundColor: "#FFFFFF", borderColor: "#747775", color: "#1F1F1F" },
  dark: { backgroundColor: "#131314", borderColor: "#8E918F", color: "#E3E3E3" },
};

type Notice = { kind: "error" | "info"; text: string };

/** Sign in with the same Bench'd account the website uses. */
export function SignIn() {
  const insets = useSafeAreaInsets();
  const scheme = useAppColorScheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const google = googleTheme[scheme];

  async function onSignIn() {
    if (!email.trim() || !password) {
      setNotice({ kind: "error", text: "Enter your email and password." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      // The account provider hears the new session and opens the app.
      await signIn(email.trim(), password);
    } catch {
      setNotice({ kind: "error", text: "That email and password don't match a Bench'd account." });
    } finally {
      setBusy(false);
    }
  }

  async function onGoogle() {
    setBusy(true);
    setNotice(null);
    const result = await lovable.auth.signInWithOAuth("google");
    setBusy(false);
    if (!result.error) return;
    if (result.error instanceof NativeSignInError && result.error.code === "cancelled") return;
    setNotice({ kind: "error", text: "Google sign-in didn't finish. Try again." });
  }

  async function onForgot() {
    if (!email.trim()) {
      setNotice({ kind: "error", text: "Enter your email first, then tap Forgot password." });
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: RESET_URL });
    setBusy(false);
    setNotice(
      error
        ? { kind: "error", text: "Couldn't send the reset email. Try again in a moment." }
        : { kind: "info", text: "Check your inbox for a link to reset your password." },
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <View style={readable} className="gap-item px-margin">
          <Text
            accessibilityRole="header"
            className="text-[28px] font-extrabold uppercase leading-[34px] text-primary"
            style={{ letterSpacing: 4 }}
          >
            Bench'd
          </Text>
          <Text className="text-[22px] font-bold leading-[28px]">Sign in to your account</Text>
          <Text variant="caption" className="pb-stack text-[15px] leading-[20px]">
            Use the same email and password as the Bench'd website.
          </Text>

          <Input
            accessibilityLabel="Email"
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
          />
          <View className="flex-row items-center gap-stack">
            <Input
              accessibilityLabel="Password"
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={() => void onSignIn()}
              className="flex-1"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              onPress={() => setShowPassword((shown) => !shown)}
              className="min-h-[44px] min-w-[56px] items-center justify-center rounded-control active:bg-secondary"
            >
              <Text className="text-[15px] font-semibold text-primary">{showPassword ? "Hide" : "Show"}</Text>
            </Pressable>
          </View>

          {notice ? (
            <Text
              accessibilityLiveRegion="polite"
              className={
                notice.kind === "error" ? "text-[15px] text-destructive" : "text-[15px] text-muted-foreground"
              }
            >
              {notice.text}
            </Text>
          ) : null}

          <Button onPress={() => void onSignIn()} disabled={busy} className={busy ? "opacity-60" : undefined}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void onGoogle()}
            className="min-h-[44px] flex-row items-center justify-center rounded-control border active:opacity-80"
            style={{
              backgroundColor: google.backgroundColor,
              borderColor: google.borderColor,
              paddingHorizontal: Platform.OS === "ios" ? 16 : 12,
              gap: Platform.OS === "ios" ? 12 : 10,
            }}
          >
            <SvgXml xml={googleLogo} width={18} height={18} accessible={false} />
            <Text className="text-[14px] font-medium leading-[20px]" style={{ color: google.color }}>
              Continue with Google
            </Text>
          </Pressable>

          <Button variant="ghost" onPress={() => void onForgot()} disabled={busy}>
            Forgot password?
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

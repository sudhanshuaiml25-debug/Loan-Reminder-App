import { Link, router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { useAuth } from "@/src/auth";
import { AuthShell } from "@/src/components/AuthForm";
import { Button, Field } from "@/src/components/ui";
import { makeStyles, spacing } from "@/src/theme";

export default function Login() {
  const s = useStyles();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) return setError("Enter email and password");
    setBusy(true);
    setError("");
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to see your loans, due dates and daily sales.">
      <Field testID="login-email-input" label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" returnKeyType="next" />
      <Field testID="login-password-input" label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Your password" returnKeyType="go" onSubmitEditing={submit} />
      {!!error && <Text testID="login-error" style={s.error}>{error}</Text>}
      <Button testID="login-submit-button" title="Log in" onPress={submit} loading={busy} />
      <View style={s.footer}>
        <Text style={s.footerText}>New vendor?</Text>
        <Link href="/register" replace testID="go-to-register-link">
          <Text style={s.link}>Register your shop</Text>
        </Link>
      </View>
    </AuthShell>
  );
}

const useStyles = makeStyles((c) => ({
  error: { color: c.error, marginBottom: spacing.md, fontSize: 14 },
  footer: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: spacing.xl },
  footerText: { color: c.muted, fontSize: 15 },
  link: { color: c.brandPrimary, fontWeight: "700", fontSize: 15 },
}));

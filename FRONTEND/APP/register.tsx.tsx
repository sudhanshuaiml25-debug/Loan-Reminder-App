import { Link, router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { useAuth } from "@/src/auth";
import { AuthShell } from "@/src/components/AuthForm";
import { Button, Field } from "@/src/components/ui";
import { makeStyles, spacing } from "@/src/theme";

export default function Register() {
  const s = useStyles();
  const { register } = useAuth();
  const [f, setF] = useState({ name: "", shop_name: "", phone: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!f.name.trim()) return setError("Please enter your name");
    if (!f.email.includes("@")) return setError("Please enter a valid email");
    if (f.password.length < 6) return setError("Password must be at least 6 characters");
    setBusy(true);
    setError("");
    try {
      await register({ ...f, email: f.email.trim() });
      router.replace("/(tabs)");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Register your shop" subtitle="Track every loan, never miss a due date.">
      <Field testID="register-name-input" label="Your name" value={f.name} onChangeText={set("name")} placeholder="e.g. Ramesh Kumar" />
      <Field testID="register-shop-input" label="Shop / business name" value={f.shop_name} onChangeText={set("shop_name")} placeholder="e.g. Ramesh Tea Stall" />
      <Field testID="register-phone-input" label="Phone number" value={f.phone} onChangeText={set("phone")} keyboardType="phone-pad" placeholder="10-digit mobile" />
      <Field testID="register-email-input" label="Email" value={f.email} onChangeText={set("email")} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" />
      <Field testID="register-password-input" label="Password" value={f.password} onChangeText={set("password")} secureTextEntry placeholder="At least 6 characters" onSubmitEditing={submit} />
      {!!error && <Text testID="register-error" style={s.error}>{error}</Text>}
      <Button testID="register-submit-button" title="Create account" onPress={submit} loading={busy} />
      <View style={s.footer}>
        <Text style={s.footerText}>Already registered?</Text>
        <Link href="/login" replace testID="go-to-login-link">
          <Text style={s.link}>Log in</Text>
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

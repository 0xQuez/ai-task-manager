import { Link } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Banner, Button, Field, Screen, styles } from "../../components/ui";
import { toAppError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";

export default function SignUp() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
      if (error) throw error;
      // With email confirmation off we get a session and are routed in automatically.
      // If confirmation is on, there is no session yet: tell the user what to do.
      if (!data.session) setNotice("Check your email to confirm your account, then sign in.");
    } catch (e) {
      setError((await toAppError(e)).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "flex-start", paddingTop: 48, gap: 14 }}>
        <Text style={styles.title}>Create account</Text>
        <Text style={styles.muted}>AI Task Manager</Text>
        {error ? <Banner message={error} /> : null}
        {notice ? <Text testID="signup-notice" style={styles.link}>{notice}</Text> : null}
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" placeholder="At least 8 characters" onSubmitEditing={submit} />
        <Button title="Sign up" onPress={submit} loading={busy} />
        <Link href="/sign-in" style={styles.link}>Have an account? Sign in</Link>
      </View>
    </Screen>
  );
}

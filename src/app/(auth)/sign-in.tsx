import { Link } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Banner, Button, Field, Screen, styles } from "../../components/ui";
import { toAppError } from "../../lib/errors";
import { supabase } from "../../lib/supabase";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  

  const submit = async () => {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid email address.");
    if (password.length < 1) return setError("Enter your password.");
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      // On success the auth listener swaps to the signed-in stack.
    } catch (e) {
      setError((await toAppError(e)).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "flex-start", paddingTop: 48, gap: 14 }}>
        <Text style={styles.title}>Sign in</Text>
        <Text style={styles.muted}>AI Task Manager</Text>
        {error ? <Banner message={error} /> : null}
        
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" placeholder="Password" onSubmitEditing={submit} />
        <Button title="Sign in" onPress={submit} loading={busy} />
        <Link href="/sign-up" style={styles.link}>No account? Sign up</Link>
      </View>
    </Screen>
  );
}

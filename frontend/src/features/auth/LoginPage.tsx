import { LockKeyhole } from "lucide-react";
import { FormEvent, useState } from "react";
import { Button } from "../../components/ui/Button";
import { api } from "../../lib/api";
import type { AuthSession } from "../../lib/types";

export function LoginPage({ onLogin }: { onLogin: (session: AuthSession) => void }) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const session = await api.login(username.trim(), password);
      onLogin(session);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Unable to sign in");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-50 px-4 py-10 text-slate-950">
      <form className="w-full max-w-sm rounded-md border border-slate-200 bg-white p-5 shadow-sm" onSubmit={submit}>
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-slate-950 text-white">
            <LockKeyhole className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-normal">Maintio CRM</h1>
            <p className="text-sm text-slate-500">Local admin sign in</p>
          </div>
        </div>

        <label className="mt-5 block text-sm font-medium text-slate-700" htmlFor="username">
          Username
        </label>
        <input
          autoComplete="username"
          className="input mt-1"
          id="username"
          onChange={(event) => setUsername(event.target.value)}
          required
          value={username}
        />

        <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="password">
          Password
        </label>
        <input
          autoComplete="current-password"
          className="input mt-1"
          id="password"
          onChange={(event) => setPassword(event.target.value)}
          required
          type="password"
          value={password}
        />

        {error ? <p className="mt-4 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}

        <Button className="mt-5 w-full" disabled={submitting} type="submit" variant="primary">
          {submitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </main>
  );
}

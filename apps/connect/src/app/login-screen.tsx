import { FormEvent, useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { connectApi } from "@social-crm/api/connect";
import { Button, Input } from "@social-crm/ui";
import { requestError } from "./format";

export function LoginScreen(props: { notice?: string | null }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  // What is unread is personal. The next person must not see the last one's.
  const queryClient = useQueryClient();
  useEffect(() => {
    queryClient.removeQueries({ queryKey: ["connect-summary"] });
    queryClient.removeQueries({ queryKey: ["connect-threads"] });
  }, [queryClient]);

  const login = useMutation({
    mutationFn: () => connectApi.login(username.trim(), password),
    onSuccess: () => {
      setPassword("");
      setError(null);
    },
    onError: (err) => setError(requestError(err))
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!username.trim() || !password || login.isPending) return;
    login.mutate();
  }

  return (
    <main className="connect-login">
      <section className="connect-login-card" aria-labelledby="connect-login-title">
        <div className="connect-login-brand">
          <img src="/sao-mai-logo.png" alt="" />
          <div>
            <h1 id="connect-login-title">Sao Mai Connect</h1>
            <p>Customer conversations from the Social CRM</p>
          </div>
        </div>
        {props.notice ? <p className="connect-notice">{props.notice}</p> : null}
        <form className="connect-login-form" onSubmit={onSubmit}>
          <Input
            label="Username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            autoFocus
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />
          {error ? (
            <p className="connect-alert" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="w-full justify-center" disabled={login.isPending || !username.trim() || !password}>
            {login.isPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <p className="connect-login-foot">Use your CRM staff account. There is no separate Connect login.</p>
      </section>
    </main>
  );
}

import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { inboxApi } from "@social-crm/api/inbox";
import { Button, Input } from "@social-crm/ui";
import { requestError } from "./format";

export function LoginScreen(props: { notice?: string | null }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const login = useMutation({
    mutationFn: () => inboxApi.login(username.trim(), password),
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
    <main className="inbox-login">
      <section className="inbox-login-card" aria-labelledby="inbox-login-title">
        <div className="inbox-login-brand">
          <img src="/sao-mai-logo.png" alt="" />
          <div>
            <h1 id="inbox-login-title">Inbox</h1>
            <p>Zalo conversations from the Social CRM</p>
          </div>
        </div>
        {props.notice ? <p className="inbox-notice">{props.notice}</p> : null}
        <form className="inbox-login-form" onSubmit={onSubmit}>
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
            <p className="inbox-alert" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="w-full justify-center" disabled={login.isPending || !username.trim() || !password}>
            {login.isPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <p className="inbox-login-foot">Use your CRM staff account. There is no separate inbox login.</p>
      </section>
    </main>
  );
}

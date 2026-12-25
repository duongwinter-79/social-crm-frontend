import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiClient, useSessionStore } from "@social-crm/api";
import { Button, Input } from "@social-crm/ui";
import { useI18n } from "@/i18n";
import { useTemplate } from "@/templates/template-provider";
import { takeRememberedLogoutReason } from "@/templates/template-transfer";
import "./login-page.css";

export function LoginPage() {
  const navigate = useNavigate();
  const { lang, setLang, copy } = useI18n();
  const { brand } = useTemplate();
  const consumeLogoutReason = useSessionStore((state) => state.consumeLogoutReason);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  // If we landed here because the previous session ended, show a small banner
  // explaining why. Consume the reason once so it doesn't repeat on re-login.
  useEffect(() => {
    const remembered = takeRememberedLogoutReason();
    const reason = consumeLogoutReason() ?? remembered;
    if (!reason || reason === "manual") return;
    if (reason === "expired") {
      setSessionNotice(copy({ en: "Your session expired. Please sign in again.", vi: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." }));
    } else if (reason === "idle") {
      setSessionNotice(copy({ en: "Signed out after inactivity.", vi: "Đã đăng xuất do không có hoạt động." }));
    } else if (reason === "remote") {
      setSessionNotice(copy({ en: "Signed out from another tab.", vi: "Đã đăng xuất từ một tab khác." }));
    }
    // We only want to read the reason once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await apiClient.login(username.trim().toLowerCase(), password);
      navigate("/dashboard");
    } catch {
      setError(copy({ en: "Incorrect username or password.", vi: "Tên đăng nhập hoặc mật khẩu không đúng." }));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-screen">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-top">
          <div className="login-brand" data-crm-shell="brand">
            <img src={brand.logoUrl ?? "/sao-mai-logo.png"} alt="" />
            <div>
              <strong>{brand.name ?? "Sao Mai CRM"}</strong>
              <span>{copy({ en: "Internal recruitment operations", vi: "Vận hành tuyển dụng nội bộ" })}</span>
            </div>
          </div>
          <div className="login-lang" role="group" aria-label={copy({ en: "Language", vi: "Ngôn ngữ" })}>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
              EN
            </button>
            <button type="button" aria-pressed={lang === "vi"} onClick={() => setLang("vi")}>
              VN
            </button>
          </div>
        </div>

        <h1 id="login-title">{copy({ en: "Sign in", vi: "Đăng nhập" })}</h1>
        {sessionNotice ? (
          <p className="login-notice" role="status">
            {sessionNotice}
          </p>
        ) : null}

        <form className="login-form" onSubmit={handleSubmit}>
          <Input
            id="username"
            label={copy({ en: "Username", vi: "Tên đăng nhập" })}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            autoFocus
          />
          <Input
            id="password"
            label={copy({ en: "Password", vi: "Mật khẩu" })}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />
          {error ? (
            <p className="login-error" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="w-full justify-center" disabled={loading}>
            {loading ? copy({ en: "Signing in…", vi: "Đang đăng nhập…" }) : copy({ en: "Sign in", vi: "Đăng nhập" })}
          </Button>
        </form>

        <p className="login-foot">
          {copy({
            en: "For Sao Mai staff only. Use the account you were given for your role.",
            vi: "Trang này chỉ dành cho nhân sự Sao Mai. Vui lòng dùng tài khoản được cấp cho vai trò của bạn."
          })}
        </p>
      </section>
    </main>
  );
}

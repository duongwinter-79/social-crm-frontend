import { QueryClient } from "@tanstack/react-query";
import { useSessionStore } from "@social-crm/api";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { forgetOnUserChange } from "./forget-on-user-change";

const LEAD = ["lead", "1"];
const signedIn = (id: string) => ({ accessToken: `token-${id}`, user: { userId: id, username: id, roles: [] } });

describe("data loaded for one person", () => {
  let queryClient: QueryClient;
  let stop: () => void;

  beforeEach(() => {
    queryClient = new QueryClient();
    useSessionStore.setState(signedIn("an"));
    stop = forgetOnUserChange(queryClient);
    queryClient.setQueryData(LEAD, { phone: "0912345678" });
  });
  afterEach(() => stop());

  it("is gone after sign-out", () => {
    useSessionStore.setState({ accessToken: null, user: null });
    expect(queryClient.getQueryData(LEAD)).toBeUndefined();
  });

  it("is gone when another person takes over the tab without a sign-out", () => {
    useSessionStore.setState(signedIn("dung"));
    expect(queryClient.getQueryData(LEAD)).toBeUndefined();
  });

  it("does not come back when a request ends after sign-out", async () => {
    let answer = (_: unknown) => {};
    const request = queryClient.fetchQuery({ queryKey: ["lead", "2"], queryFn: () => new Promise((resolve) => (answer = resolve)) });
    request.catch(() => undefined);
    await Promise.resolve();
    useSessionStore.setState({ accessToken: null, user: null });
    answer({ phone: "0987654321" });
    await new Promise((resolve) => setTimeout(resolve));
    expect(queryClient.getQueryData(["lead", "2"])).toBeUndefined();
  });

  it("stays when the same person's token is refreshed", () => {
    useSessionStore.setState({ ...signedIn("an"), accessToken: "newer" });
    expect(queryClient.getQueryData(LEAD)).toBeDefined();
  });
});

import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConnectPage } from "./app/connect-page";
import "./styles/index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    // Polling stops while the tab is hidden, so check for new messages as soon as
    // the tab is shown again instead of waiting for the next poll.
    queries: { retry: false, refetchOnWindowFocus: true }
  }
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ConnectPage />
    </QueryClientProvider>
  </React.StrictMode>
);

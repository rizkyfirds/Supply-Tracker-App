"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WalletProvider, IotaClientProvider } from "@iota/dapp-kit";
import { getFullnodeUrl } from "@iota/iota-sdk/client";
import "@iota/dapp-kit/dist/index.css";

export default function Providers({
  children,
}: {
  children: React.ReactNode;
}) {
  // ✅ QueryClient dibuat DI CLIENT
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <IotaClientProvider
        networks={{
          testnet: { url: getFullnodeUrl("testnet") },
        }}
        defaultNetwork="testnet"
      >
        <WalletProvider autoConnect>
          {children}
        </WalletProvider>
      </IotaClientProvider>
    </QueryClientProvider>
  );
}

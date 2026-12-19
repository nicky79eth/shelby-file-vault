"use client";

import { AptosWalletAdapterProvider } from "@aptos-labs/wallet-adapter-react";
import { PropsWithChildren } from "react";

export default function AppProviders({ children }: PropsWithChildren) {
  return (
    <AptosWalletAdapterProvider
      autoConnect
      optInWallets={["Petra", "Nightly", "Pontem Wallet", "Backpack", "OKX Wallet"]}
    >
      {children}
    </AptosWalletAdapterProvider>
  );
}

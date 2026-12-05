// providers/QueryProvider.tsx
"use client"; // needed in Next.js App Router

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import * as React from "react";

export default function QueryProvider({ children }: { children: React.ReactNode }) {
    // useState ensures one client per browser session, not one per render
    const [queryClient] = React.useState(
        () =>
            new QueryClient({
                defaultOptions: {
                    queries: {
                        staleTime: 30 * 1000, // data stays fresh for 1 min
                    },
                },
            })
    );

    return (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );
}
import { UserButton } from "@clerk/nextjs"

import { ModeToggle } from "@/components/ui/mode-toggle"

export default function Page() {
  return (
    <main className="flex min-h-svh items-start justify-between p-6">
      <h1 className="text-2xl font-semibold">Hello World</h1>
      <div className="flex items-center gap-3">
        <ModeToggle />
        <UserButton />
      </div>
    </main>
  )
}

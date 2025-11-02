"use client"

export default function TypingIndicator({ users }) {
  return (
    <div className="px-4 py-2 text-sm text-muted-foreground bg-muted">
      <p>
        {users.map((u) => u.username).join(", ")} {users.length === 1 ? "is" : "are"} typing
        <span className="inline-block ml-1">
          <span className="inline-block w-1 h-1 bg-muted-foreground rounded-full animate-bounce"></span>
          <span className="inline-block w-1 h-1 bg-muted-foreground rounded-full animate-bounce mx-1"></span>
          <span className="inline-block w-1 h-1 bg-muted-foreground rounded-full animate-bounce"></span>
        </span>
      </p>
    </div>
  )
}

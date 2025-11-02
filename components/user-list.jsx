"use client"

export default function UserList({ users, userCount, onSelectUser }) {
  return (
    <div className="w-64 border-r border-border bg-muted p-4 hidden lg:block overflow-y-auto">
      <h3 className="font-bold text-lg mb-4 text-foreground">Users Online ({userCount})</h3>
      <div className="space-y-2">
        {users.map((user) => (
          <button
            key={user.id}
            onClick={() => onSelectUser(user)}
            className="w-full text-left flex items-center gap-2 p-2 rounded hover:bg-background transition"
          >
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <span className="text-sm text-foreground truncate hover:underline">{user.username}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

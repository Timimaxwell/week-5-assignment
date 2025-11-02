"use client"

export default function ChannelList({ channels, currentRoom, onSwitchRoom }) {
  return (
    <div className="p-4">
      <h3 className="font-bold text-lg mb-4 text-foreground">Channels</h3>
      <div className="space-y-2">
        {channels.map((channel) => (
          <button
            key={channel.name}
            onClick={() => onSwitchRoom(channel.name)}
            className={`w-full text-left px-3 py-2 rounded transition ${
              currentRoom === channel.name
                ? "bg-primary text-primary-foreground"
                : "hover:bg-background text-foreground"
            }`}
          >
            <div className="font-medium text-sm"># {channel.name}</div>
            <div className="text-xs opacity-70">{channel.userCount} online</div>
          </button>
        ))}
      </div>
    </div>
  )
}

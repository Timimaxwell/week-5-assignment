"use client"

import { Bell } from "lucide-react"

export default function StatusBar({ status, room, userCount, unreadCount, onNotificationClick }) {
  const statusColor = status === "connected" ? "bg-green-500" : status === "connecting" ? "bg-yellow-500" : "bg-red-500"
  const statusText = status === "connected" ? "Connected" : status === "connecting" ? "Connecting..." : "Disconnected"

  const totalUnread = (unreadCount?.messages || 0) + (unreadCount?.privateMessages || 0)

  return (
    <div className="bg-primary text-primary-foreground p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">{room}</h2>
          <p className="text-sm opacity-90">{userCount} online</p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={onNotificationClick}
            className="relative p-2 hover:bg-primary-foreground hover:bg-opacity-10 rounded transition"
          >
            <Bell className="w-5 h-5" />
            {totalUnread > 0 && (
              <span className="absolute top-0 right-0 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {totalUnread}
              </span>
            )}
          </button>

          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${statusColor}`}></div>
            <span className="text-sm">{statusText}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

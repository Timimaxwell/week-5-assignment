"use client"

import { X, Bell, Volume2, VolumeX } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function NotificationCenter({
  notifications,
  isOpen,
  onClose,
  soundEnabled,
  onToggleSound,
  onRequestPermission,
}) {
  if (!isOpen) return null

  return (
    <div className="fixed bottom-4 right-4 w-80 bg-white rounded-lg shadow-lg border border-border z-50">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5" />
          <h3 className="font-bold">Notifications</h3>
        </div>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="max-h-96 overflow-y-auto p-4 space-y-3">
        {notifications.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No notifications</p>
        ) : (
          notifications.map((notif) => (
            <div key={notif.id} className="p-3 bg-muted rounded text-sm">
              <p className="font-semibold text-foreground">
                {notif.type === "message" && "New message in " + notif.room}
                {notif.type === "private" && "New private message from " + notif.sender}
                {notif.type === "user-joined" && notif.username + " joined"}
                {notif.type === "user-left" && notif.username + " left"}
              </p>
              {notif.content && <p className="text-muted-foreground text-xs mt-1">{notif.content}</p>}
              <p className="text-xs text-muted-foreground mt-1">{new Date(notif.timestamp).toLocaleTimeString()}</p>
            </div>
          ))
        )}
      </div>

      <div className="p-4 border-t border-border space-y-2">
        <Button onClick={onToggleSound} variant="outline" className="w-full bg-transparent" size="sm">
          {soundEnabled ? <Volume2 className="w-4 h-4 mr-2" /> : <VolumeX className="w-4 h-4 mr-2" />}
          {soundEnabled ? "Sound On" : "Sound Off"}
        </Button>
        <Button onClick={onRequestPermission} variant="outline" className="w-full bg-transparent" size="sm">
          Enable Browser Notifications
        </Button>
      </div>
    </div>
  )
}

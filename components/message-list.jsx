"use client"

import { useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"

export default function MessageList({
  messages,
  currentUser,
  reactions = {},
  onReact,
  hasMoreMessages = false,
  isLoadingOlder = false,
  onLoadOlder,
}) {
  const messagesEndRef = useRef(null)
  const loadMoreButtonRef = useRef(null)

  const reactionEmojis = ["👍", "❤️", "😂", "😮", "😢", "🔥"]

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const getMessageReactions = (messageId) => {
    return reactions[messageId] || []
  }

  const groupReactions = (reactionList) => {
    return reactionList.reduce((acc, r) => {
      if (!acc[r.reaction]) {
        acc[r.reaction] = []
      }
      acc[r.reaction].push(r.username)
      return acc
    }, {})
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-background">
      {hasMoreMessages && (
        <div className="flex justify-center mb-4">
          <Button ref={loadMoreButtonRef} onClick={onLoadOlder} disabled={isLoadingOlder} variant="outline" size="sm">
            {isLoadingOlder ? "Loading..." : "Load Older Messages"}
          </Button>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="flex items-center justify-center h-full text-muted-foreground">
          <p>No messages yet. Start the conversation!</p>
        </div>
      ) : (
        messages.map((message) => {
          const messageReactions = getMessageReactions(message.id)
          const groupedReactions = groupReactions(messageReactions)

          return (
            <div
              key={message.id}
              className={`flex ${message.sender === currentUser.username ? "justify-end" : "justify-start"}`}
            >
              <div className="max-w-xs">
                <div
                  className={`px-4 py-2 rounded-lg ${
                    message.sender === currentUser.username
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground"
                  }`}
                >
                  <p className="text-xs font-semibold mb-1">
                    {message.sender === currentUser.username ? "You" : message.sender}
                  </p>
                  <p className="break-words">{message.content}</p>
                  <p className="text-xs opacity-70 mt-1">{new Date(message.timestamp).toLocaleTimeString()}</p>
                </div>

                {messageReactions.length > 0 && (
                  <div className="flex gap-1 mt-2 flex-wrap">
                    {Object.entries(groupedReactions).map(([emoji, usernames]) => (
                      <button
                        key={emoji}
                        onClick={() => onReact(message.id, emoji)}
                        title={usernames.join(", ")}
                        className="bg-muted text-foreground text-xs px-2 py-1 rounded hover:bg-primary hover:text-primary-foreground transition"
                      >
                        {emoji} {usernames.length}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex gap-1 mt-2">
                  {reactionEmojis.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => onReact(message.id, emoji)}
                      className="opacity-0 hover:opacity-100 text-lg transition"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )
        })
      )}
      <div ref={messagesEndRef} />
    </div>
  )
}

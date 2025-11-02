"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import MessageList from "@/components/message-list"
import UserList from "@/components/user-list"
import TypingIndicator from "@/components/typing-indicator"
import StatusBar from "@/components/status-bar"
import ChannelList from "@/components/channel-list"
import PrivateMessagePanel from "@/components/private-message-panel"
import NotificationCenter from "@/components/notification-center"
import SearchBar from "@/components/search-bar"

export default function ChatRoom({ socket, user }) {
  const [messages, setMessages] = useState([])
  const [users, setUsers] = useState([])
  const [messageInput, setMessageInput] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const [typingUsers, setTypingUsers] = useState([])
  const [userCount, setUserCount] = useState(0)
  const [connectionStatus, setConnectionStatus] = useState("connecting")
  const [authToken, setAuthToken] = useState(null)
  const [channels, setChannels] = useState([])
  const [currentRoom, setCurrentRoom] = useState(user.room)
  const [selectedPrivateUser, setSelectedPrivateUser] = useState(null)
  const [privateMessages, setPrivateMessages] = useState([])
  const [messageReactions, setMessageReactions] = useState({})
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState({ messages: 0, privateMessages: 0 })
  const [showNotificationCenter, setShowNotificationCenter] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState([])
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [isLoadingOlder, setIsLoadingOlder] = useState(false)
  const [hasMoreMessages, setHasMoreMessages] = useState(false)
  const [messageLoadOffset, setMessageLoadOffset] = useState(0)

  const notificationAudioRef = useRef(
    new Audio("data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAAB9AAACABAAZGF0YQIAAAAAAAA="),
  )
  const typingTimeoutRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)

  useEffect(() => {
    if (!socket) return

    socket.on("connect", () => {
      console.log("[v0] Connected to server")
      setConnectionStatus("connected")
      socket.emit("channels:list")
      socket.emit("unread:get")
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current)
    })

    socket.on("auth:token", (data) => {
      setAuthToken(data.token)
      localStorage.setItem("chatToken", data.token)
    })

    socket.on("room:init", (data) => {
      setMessages(data.messages)
      setUsers(data.users)
      setUserCount(data.userCount)
      setCurrentRoom(data.room)
      setSelectedPrivateUser(null)
      setHasMoreMessages(data.hasMore || false)
      setMessageLoadOffset(0)
    })

    socket.on("message:received", (message) => {
      setMessages((prev) => [...prev, message])
    })

    socket.on("message:older-loaded", (data) => {
      setMessages((prev) => [...data.messages, ...prev])
      setHasMoreMessages(data.hasMore || false)
      setMessageLoadOffset(data.offset || 0)
      setIsLoadingOlder(false)
    })

    socket.on("message:search-results", (data) => {
      setSearchResults(data.results || [])
    })

    socket.on("user:joined", (data) => {
      setUserCount(data.userCount)
    })

    socket.on("user:left", (data) => {
      setUserCount(data.userCount)
    })

    socket.on("user:typing", (data) => {
      setTypingUsers((prev) => {
        const filtered = prev.filter((u) => u.username !== data.username)
        if (data.isTyping) {
          return [...filtered, { username: data.username }]
        }
        return filtered
      })
    })

    socket.on("message:private:received", (message) => {
      if (selectedPrivateUser?.username === message.sender) {
        setPrivateMessages((prev) => [...prev, message])
      }
    })

    socket.on("message:private:sent", (message) => {
      setPrivateMessages((prev) => [...prev, message])
    })

    socket.on("message:reactions:updated", (data) => {
      setMessageReactions((prev) => ({
        ...prev,
        [data.messageId]: data.reactions,
      }))
    })

    socket.on("channels:list", (channelList) => {
      setChannels(channelList)
    })

    socket.on("notification:new-message", (notification) => {
      addNotification(notification)
      playNotificationSound()
      showBrowserNotification(notification)
    })

    socket.on("notification:private-message", (notification) => {
      addNotification(notification)
      playNotificationSound()
      showBrowserNotification(notification)
    })

    socket.on("notification:room-activity", (notification) => {
      addNotification(notification)
    })

    socket.on("unread:count", (unread) => {
      setUnreadCount(unread)
    })

    socket.on("error", (errorMessage) => {
      console.error("[v0] Socket error:", errorMessage)
    })

    socket.on("disconnect", () => {
      setConnectionStatus("disconnected")
      reconnectTimeoutRef.current = setTimeout(() => {
        setConnectionStatus("connecting")
      }, 3000)
    })

    return () => {
      socket.off("connect")
      socket.off("auth:token")
      socket.off("room:init")
      socket.off("message:received")
      socket.off("message:older-loaded")
      socket.off("message:search-results")
      socket.off("user:joined")
      socket.off("user:left")
      socket.off("user:typing")
      socket.off("message:private:received")
      socket.off("message:private:sent")
      socket.off("message:reactions:updated")
      socket.off("channels:list")
      socket.off("notification:new-message")
      socket.off("notification:private-message")
      socket.off("notification:room-activity")
      socket.off("unread:count")
      socket.off("error")
      socket.off("disconnect")
    }
  }, [socket, selectedPrivateUser])

  const addNotification = useCallback((notification) => {
    const id = `notif-${Date.now()}`
    setNotifications((prev) => [...prev, { ...notification, id }])
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id))
    }, 5000)
  }, [])

  const playNotificationSound = useCallback(() => {
    if (soundEnabled && notificationAudioRef.current) {
      notificationAudioRef.current.play().catch((e) => console.log("[v0] Audio play error:", e))
    }
  }, [soundEnabled])

  const showBrowserNotification = useCallback((notification) => {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("Chat App", {
        body: notification.sender
          ? `${notification.sender}: ${notification.content}`
          : `${notification.type}: ${notification.content}`,
        icon: "/favicon.ico",
      })
    }
  }, [])

  const handleSendMessage = (e) => {
    e.preventDefault()
    if (messageInput.trim() && socket && connectionStatus === "connected") {
      socket.emit("message:send", { content: messageInput })
      setMessageInput("")
      setIsTyping(false)
      socket.emit("user:typing", { isTyping: false })
    }
  }

  const handleSendPrivateMessage = (content) => {
    if (selectedPrivateUser && socket) {
      socket.emit("message:private", {
        recipientUsername: selectedPrivateUser.username,
        content,
      })
    }
  }

  const handleSwitchRoom = (roomName) => {
    if (socket) {
      socket.emit("room:switch", { room: roomName })
      setSelectedPrivateUser(null)
      setPrivateMessages([])
    }
  }

  const handleReactToMessage = (messageId, reaction) => {
    if (socket) {
      socket.emit("message:react", { messageId, reaction })
    }
  }

  const handleInputChange = (e) => {
    setMessageInput(e.target.value)

    if (!isTyping) {
      setIsTyping(true)
      socket.emit("user:typing", { isTyping: true })
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false)
      socket.emit("user:typing", { isTyping: false })
    }, 1000)
  }

  const handleSearch = (query) => {
    setSearchQuery(query)
    if (query.trim() && socket) {
      socket.emit("message:search", { query, room: currentRoom })
      setShowSearchResults(true)
    } else {
      setSearchResults([])
      setShowSearchResults(false)
    }
  }

  const handleLoadOlderMessages = () => {
    if (socket && hasMoreMessages && !isLoadingOlder) {
      setIsLoadingOlder(true)
      socket.emit("message:load-older", { room: currentRoom, offset: messageLoadOffset })
    }
  }

  const handleRequestNotificationPermission = () => {
    if ("Notification" in window) {
      Notification.requestPermission().then((permission) => {
        console.log(`[v0] Notification permission: ${permission}`)
      })
    }
  }

  return (
    <div className="flex h-full flex-col">
      <StatusBar
        status={connectionStatus}
        room={currentRoom}
        userCount={userCount}
        unreadCount={unreadCount}
        onNotificationClick={() => setShowNotificationCenter(true)}
      />

      <div className="flex flex-1 overflow-hidden">
        <div className="w-56 border-r border-border bg-muted overflow-y-auto hidden lg:block">
          <ChannelList channels={channels} currentRoom={currentRoom} onSwitchRoom={handleSwitchRoom} />
        </div>

        <UserList users={users} userCount={userCount} onSelectUser={setSelectedPrivateUser} />

        <div className="flex-1 flex flex-col">
          {selectedPrivateUser ? (
            <PrivateMessagePanel
              user={selectedPrivateUser}
              messages={privateMessages}
              onSendMessage={handleSendPrivateMessage}
              onClose={() => {
                setSelectedPrivateUser(null)
                setPrivateMessages([])
                socket.emit("unread:clear-private")
              }}
            />
          ) : (
            <>
              <SearchBar onSearch={handleSearch} />

              {showSearchResults ? (
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-background">
                  <h3 className="font-bold text-lg">Search Results ({searchResults.length})</h3>
                  {searchResults.length === 0 ? (
                    <p className="text-muted-foreground">No results found for "{searchQuery}"</p>
                  ) : (
                    searchResults.map((msg) => (
                      <div key={msg.id} className="p-3 bg-muted rounded">
                        <p className="text-xs font-semibold text-foreground">{msg.sender}</p>
                        <p className="text-sm text-foreground mt-1">{msg.content}</p>
                        <p className="text-xs text-muted-foreground mt-1">{new Date(msg.timestamp).toLocaleString()}</p>
                      </div>
                    ))
                  )}
                  <Button onClick={() => setShowSearchResults(false)} variant="outline" className="w-full">
                    Back to Chat
                  </Button>
                </div>
              ) : (
                <>
                  <MessageList
                    messages={messages}
                    currentUser={user}
                    reactions={messageReactions}
                    onReact={handleReactToMessage}
                    hasMoreMessages={hasMoreMessages}
                    isLoadingOlder={isLoadingOlder}
                    onLoadOlder={handleLoadOlderMessages}
                  />

                  {typingUsers.length > 0 && <TypingIndicator users={typingUsers} />}

                  <form onSubmit={handleSendMessage} className="p-4 border-t border-border bg-background">
                    <div className="flex gap-2">
                      <Input
                        type="text"
                        placeholder="Type a message..."
                        value={messageInput}
                        onChange={handleInputChange}
                        className="flex-1"
                        disabled={connectionStatus !== "connected"}
                      />
                      <Button type="submit" disabled={!messageInput.trim() || connectionStatus !== "connected"}>
                        Send
                      </Button>
                    </div>
                  </form>
                </>
              )}
            </>
          )}
        </div>
      </div>

      <NotificationCenter
        notifications={notifications}
        isOpen={showNotificationCenter}
        onClose={() => setShowNotificationCenter(false)}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled(!soundEnabled)}
        onRequestPermission={handleRequestNotificationPermission}
      />
    </div>
  )
}

"use client"

import { useState, useEffect } from "react"
import { io } from "socket.io-client"
import ChatRoom from "@/components/chat-room"
import LoginForm from "@/components/login-form"

export default function Home() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [socket, setSocket] = useState(null)
  const [user, setUser] = useState(null)

  useEffect(() => {
    if (isAuthenticated && user) {
      const socketInstance = io("http://localhost:5000", {
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        reconnectionAttempts: 5,
      })

      socketInstance.on("connect", () => {
        console.log("[v0] Connected to server")
        socketInstance.emit("user:join", { username: user.username, room: user.room || "general" })
      })

      socketInstance.on("connect_error", (error) => {
        console.error("[v0] Connection error:", error)
      })

      setSocket(socketInstance)

      return () => {
        socketInstance.disconnect()
      }
    }
  }, [isAuthenticated, user])

  const handleLogin = (username, room = "general") => {
    setUser({ username, room })
    setIsAuthenticated(true)
  }

  if (!isAuthenticated) {
    return <LoginForm onLogin={handleLogin} />
  }

  return <main className="h-screen bg-background">{socket && <ChatRoom socket={socket} user={user} />}</main>
}

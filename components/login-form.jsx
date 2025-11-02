"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function LoginForm({ onLogin }) {
  const [username, setUsername] = useState("")
  const [room, setRoom] = useState("general")
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    const storedUsername = localStorage.getItem("chatUsername")
    const storedRoom = localStorage.getItem("chatRoom")
    if (storedUsername) {
      setUsername(storedUsername)
      setRoom(storedRoom || "general")
    }
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    setError("")

    if (!username.trim()) {
      setError("Username is required")
      return
    }

    if (username.length < 2 || username.length > 20) {
      setError("Username must be between 2 and 20 characters")
      return
    }

    setIsLoading(true)

    localStorage.setItem("chatUsername", username)
    localStorage.setItem("chatRoom", room)

    setTimeout(() => {
      onLogin(username, room)
      setIsLoading(false)
    }, 500)
  }

  return (
    <div className="flex items-center justify-center h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="bg-white rounded-lg shadow-lg p-8 w-full max-w-md">
        <h1 className="text-3xl font-bold text-center mb-2 text-foreground">Chat App</h1>
        <p className="text-center text-muted-foreground mb-6">Join the conversation</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded text-sm">{error}</div>
          )}

          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">Username</label>
            <Input
              type="text"
              placeholder="Enter your username (2-20 characters)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isLoading}
              maxLength={20}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">Room</label>
            <select
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              disabled={isLoading}
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground disabled:opacity-50"
            >
              <option value="general">General</option>
              <option value="random">Random</option>
              <option value="announcements">Announcements</option>
            </select>
          </div>

          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Joining..." : "Join Chat"}
          </Button>
        </form>
      </div>
    </div>
  )
}

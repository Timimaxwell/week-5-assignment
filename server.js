import express from "express"
import { createServer } from "http"
import { Server } from "socket.io"
import cors from "cors"
import jwt from "jsonwebtoken"

const app = express()
const httpServer = createServer(app)
const io = new Server(httpServer, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"],
  },
  maxHttpBufferSize: 1e6,
  transports: ["websocket", "polling"],
})

app.use(cors())
app.use(express.json())

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-change-in-production"
const MAX_MESSAGE_HISTORY = 50

const activeUsers = new Map()
const chatRooms = new Map()
const messageHistory = new Map()
const userConnections = new Map()
const privateMessages = new Map()
const messageReactions = new Map()
const unreadMessages = new Map()
const userSearchIndex = new Map()

chatRooms.set("general", { name: "general", users: new Set(), createdAt: new Date() })
messageHistory.set("general", [])

const defaultChannels = ["general", "random", "announcements", "introductions", "help"]
defaultChannels.forEach((channel) => {
  if (!chatRooms.has(channel)) {
    chatRooms.set(channel, { name: channel, users: new Set(), createdAt: new Date() })
    messageHistory.set(channel, [])
  }
})

io.on("connection", (socket) => {
  console.log(`[v0] User connected: ${socket.id}`)

  socket.on("user:join", (userData) => {
    const { username, room = "general", token } = userData

    if (!username || username.trim() === "") {
      socket.emit("error", "Username is required")
      return
    }

    try {
      if (token) {
        jwt.verify(token, JWT_SECRET)
      } else {
        const newToken = jwt.sign({ username, socketId: socket.id }, JWT_SECRET, { expiresIn: "24h" })
        socket.emit("auth:token", { token: newToken })
      }
    } catch (err) {
      socket.emit("error", "Authentication failed")
      return
    }

    activeUsers.set(socket.id, { username, room, joinedAt: new Date(), isOnline: true })
    userConnections.set(socket.id, socket)
    userSearchIndex.set(username.toLowerCase(), socket.id)

    if (!unreadMessages.has(socket.id)) {
      unreadMessages.set(socket.id, { messages: 0, privateMessages: 0 })
    }

    socket.join(room)

    if (!chatRooms.has(room)) {
      chatRooms.set(room, { name: room, users: new Set(), createdAt: new Date() })
      messageHistory.set(room, [])
    }

    chatRooms.get(room).users.add(socket.id)

    io.to(room).emit("user:joined", {
      username,
      userId: socket.id,
      userCount: chatRooms.get(room).users.size,
      timestamp: new Date(),
      status: "online",
    })

    const roomUsers = Array.from(chatRooms.get(room).users).map((id) => {
      const user = activeUsers.get(id)
      return { id, username: user?.username, status: "online" }
    })

    const recentMessages = (messageHistory.get(room) || []).slice(-MAX_MESSAGE_HISTORY)

    socket.emit("room:init", {
      room,
      users: roomUsers,
      messages: recentMessages,
      userCount: roomUsers.length,
      hasMore: (messageHistory.get(room) || []).length > MAX_MESSAGE_HISTORY,
    })

    console.log(`[v0] User ${username} joined room: ${room}`)
  })

  socket.on("message:send", (data) => {
    const user = activeUsers.get(socket.id)
    if (!user) return

    const message = {
      id: `msg-${Date.now()}-${Math.random()}`,
      sender: user.username,
      senderId: socket.id,
      content: data.content,
      timestamp: new Date(),
      room: user.room,
      read: false,
      readBy: [],
    }

    if (!messageHistory.has(user.room)) {
      messageHistory.set(user.room, [])
    }

    const history = messageHistory.get(user.room)
    history.push(message)

    if (history.length > MAX_MESSAGE_HISTORY * 2) {
      history.splice(0, MAX_MESSAGE_HISTORY)
    }

    io.to(user.room).emit("message:received", message)

    const roomUsers = Array.from(chatRooms.get(user.room).users || [])
    roomUsers.forEach((userId) => {
      if (userId !== socket.id) {
        const userSocket = userConnections.get(userId)
        if (userSocket) {
          const unread = unreadMessages.get(userId) || { messages: 0, privateMessages: 0 }
          unread.messages += 1
          unreadMessages.set(userId, unread)

          userSocket.emit("notification:new-message", {
            type: "message",
            room: user.room,
            sender: user.username,
            content: message.content.substring(0, 50),
            unreadCount: unread.messages,
            timestamp: new Date(),
          })
        }
      }
    })
  })

  socket.on("message:load-older", (data) => {
    const { room, offset = 0 } = data
    const history = messageHistory.get(room) || []
    const start = Math.max(0, history.length - MAX_MESSAGE_HISTORY * (offset + 2))
    const end = Math.max(0, history.length - MAX_MESSAGE_HISTORY * (offset + 1))

    socket.emit("message:older-loaded", {
      messages: history.slice(start, end),
      hasMore: start > 0,
      offset: offset + 1,
    })
  })

  socket.on("message:search", (data) => {
    const { query, room } = data
    const history = messageHistory.get(room) || []
    const lowerQuery = query.toLowerCase()

    const results = history.filter((msg) => msg.content.toLowerCase().includes(lowerQuery)).slice(-20)

    socket.emit("message:search-results", { results })
  })

  socket.on("user:typing", (data) => {
    const user = activeUsers.get(socket.id)
    if (!user) return

    socket.to(user.room).emit("user:typing", {
      username: user.username,
      isTyping: data.isTyping,
    })
  })

  socket.on("message:private", (data) => {
    const sender = activeUsers.get(socket.id)
    if (!sender) return

    const recipientSocketId = userSearchIndex.get(data.recipientUsername.toLowerCase())
    const recipientSocket = userConnections.get(recipientSocketId)

    if (!recipientSocket) {
      socket.emit("error", "User not found")
      return
    }

    const privateMessage = {
      id: `pmsg-${Date.now()}-${Math.random()}`,
      sender: sender.username,
      senderId: socket.id,
      recipient: data.recipientUsername,
      recipientId: recipientSocket.id,
      content: data.content,
      timestamp: new Date(),
      read: false,
    }

    const conversationKey = [socket.id, recipientSocket.id].sort().join("-")
    if (!privateMessages.has(conversationKey)) {
      privateMessages.set(conversationKey, [])
    }
    privateMessages.get(conversationKey).push(privateMessage)

    recipientSocket.emit("message:private:received", privateMessage)

    const unread = unreadMessages.get(recipientSocket.id) || { messages: 0, privateMessages: 0 }
    unread.privateMessages += 1
    unreadMessages.set(recipientSocket.id, unread)

    recipientSocket.emit("notification:private-message", {
      type: "private",
      sender: sender.username,
      content: privateMessage.content.substring(0, 50),
      unreadCount: unread.privateMessages,
      timestamp: new Date(),
    })

    socket.emit("message:private:sent", privateMessage)
  })

  socket.on("room:switch", (data) => {
    const user = activeUsers.get(socket.id)
    if (!user) return

    const oldRoom = user.room

    socket.leave(oldRoom)
    if (chatRooms.has(oldRoom)) {
      chatRooms.get(oldRoom).users.delete(socket.id)
      io.to(oldRoom).emit("user:left", {
        username: user.username,
        userCount: chatRooms.get(oldRoom).users.size,
      })
    }

    const newRoom = data.room
    socket.join(newRoom)

    if (!chatRooms.has(newRoom)) {
      chatRooms.set(newRoom, { name: newRoom, users: new Set(), createdAt: new Date() })
      messageHistory.set(newRoom, [])
    }

    chatRooms.get(newRoom).users.add(socket.id)
    user.room = newRoom

    io.to(oldRoom).emit("notification:room-activity", {
      type: "user-left",
      username: user.username,
      room: oldRoom,
      timestamp: new Date(),
    })

    io.to(newRoom).emit("user:joined", {
      username: user.username,
      userCount: chatRooms.get(newRoom).users.size,
    })

    io.to(newRoom).emit("notification:room-activity", {
      type: "user-joined",
      username: user.username,
      room: newRoom,
      timestamp: new Date(),
    })

    const roomUsers = Array.from(chatRooms.get(newRoom).users).map((id) => {
      const u = activeUsers.get(id)
      return { id, username: u?.username, status: "online" }
    })

    const recentMessages = (messageHistory.get(newRoom) || []).slice(-MAX_MESSAGE_HISTORY)

    socket.emit("room:init", {
      room: newRoom,
      users: roomUsers,
      messages: recentMessages,
      userCount: roomUsers.length,
      hasMore: (messageHistory.get(newRoom) || []).length > MAX_MESSAGE_HISTORY,
    })

    console.log(`[v0] User ${user.username} switched from ${oldRoom} to ${newRoom}`)
  })

  socket.on("message:react", (data) => {
    const user = activeUsers.get(socket.id)
    if (!user) return

    const { messageId, reaction } = data

    if (!messageReactions.has(messageId)) {
      messageReactions.set(messageId, [])
    }

    const reactions = messageReactions.get(messageId)
    const existingIndex = reactions.findIndex((r) => r.username === user.username && r.reaction === reaction)

    if (existingIndex !== -1) {
      reactions.splice(existingIndex, 1)
    } else {
      reactions.push({
        username: user.username,
        reaction,
        timestamp: new Date(),
      })
    }

    io.to(user.room).emit("message:reactions:updated", {
      messageId,
      reactions: messageReactions.get(messageId),
    })
  })

  socket.on("message:read", (data) => {
    const user = activeUsers.get(socket.id)
    if (!user) return

    const { messageId, room } = data

    const unread = unreadMessages.get(socket.id)
    if (unread && unread.messages > 0) {
      unread.messages = Math.max(0, unread.messages - 1)
    }

    io.to(room).emit("message:read:updated", {
      messageId,
      readBy: user.username,
    })
  })

  socket.on("unread:clear-private", () => {
    const unread = unreadMessages.get(socket.id)
    if (unread) {
      unread.privateMessages = 0
    }
  })

  socket.on("unread:get", () => {
    const unread = unreadMessages.get(socket.id) || { messages: 0, privateMessages: 0 }
    socket.emit("unread:count", unread)
  })

  socket.on("channels:list", () => {
    const channels = Array.from(chatRooms.values()).map((room) => ({
      name: room.name,
      userCount: room.users.size,
      createdAt: room.createdAt,
    }))
    socket.emit("channels:list", channels)
  })

  socket.on("disconnect", () => {
    const user = activeUsers.get(socket.id)
    if (user) {
      const room = user.room

      if (chatRooms.has(room)) {
        chatRooms.get(room).users.delete(socket.id)
      }

      io.to(room).emit("user:left", {
        username: user.username,
        userCount: chatRooms.get(room)?.users.size || 0,
        timestamp: new Date(),
      })

      io.to(room).emit("notification:room-activity", {
        type: "user-left",
        username: user.username,
        timestamp: new Date(),
      })

      userSearchIndex.delete(user.username.toLowerCase())
      activeUsers.delete(socket.id)
      userConnections.delete(socket.id)
      unreadMessages.delete(socket.id)
      console.log(`[v0] User disconnected: ${user.username}`)
    }
  })
})

const PORT = process.env.PORT || 5000
httpServer.listen(PORT, () => {
  console.log(`[v0] Server running on port ${PORT}`)
})

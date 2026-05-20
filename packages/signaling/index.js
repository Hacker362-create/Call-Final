const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 5001;

// Keep track of connected users
const users = new Map(); // socket.id -> { username, room }

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join', ({ username, room }) => {
    socket.join(room);
    users.set(socket.id, { username, room });
    console.log(`${username} joined room: ${room}`);

    // Notify others in the room
    socket.to(room).emit('user-joined', { username, socketId: socket.id });

    // Send list of existing users to the new user
    const roomUsers = Array.from(users.entries())
      .filter(([id, data]) => data.room === room && id !== socket.id)
      .map(([id, data]) => ({ socketId: id, username: data.username }));

    socket.emit('room-users', roomUsers);
  });

  // Signaling: Offer
  socket.on('offer', ({ offer, to, type }) => {
    console.log(`Forwarding ${type || 'video'} offer from ${socket.id} to ${to}`);
    socket.to(to).emit('offer', { offer, from: socket.id, type });
  });

  // Signaling: Answer
  socket.on('answer', ({ answer, to }) => {
    console.log(`Forwarding answer from ${socket.id} to ${to}`);
    socket.to(to).emit('answer', { answer, from: socket.id });
  });

  // Signaling: ICE Candidate
  socket.on('ice-candidate', ({ candidate, to }) => {
    // console.log(`Forwarding ICE candidate to ${to}`);
    socket.to(to).emit('ice-candidate', { candidate, from: socket.id });
  });

  socket.on('disconnect', () => {
    const userData = users.get(socket.id);
    if (userData) {
      const { username, room } = userData;
      socket.to(room).emit('user-left', { socketId: socket.id, username });
      users.delete(socket.id);
      console.log(`${username} disconnected`);
    }
  });
});

app.get('/health', (req, res) => {
  res.send('Telly Signaling Server is healthy');
});

server.listen(PORT, () => {
  console.log(`Signaling server running on port ${PORT}`);
});

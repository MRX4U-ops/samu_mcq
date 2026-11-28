const battleEngine = require('./battleEngine');
const communityStore = require('./communityStore');
const leaderboardService = require('./leaderboardService');

const socketService = (io) => {
  battleEngine.init(io);
  communityStore.init(io);
  leaderboardService.init(io);

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('community_join', () => {
      socket.join('community_hub');
    });

    socket.on('player_join', async ({ roomCode, userId, name, avatarUrl, groupNo }) => {
      try {
        if (!roomCode || !userId) {
          socket.emit('error', { message: 'Missing roomCode or userId' });
          return;
        }
        const code = String(roomCode).trim().toUpperCase();
        const result = await battleEngine.addParticipant(code, userId, name, socket.id, { avatarUrl, groupNo });

        if (result.error) {
          socket.emit('error', { message: result.error });
          return;
        }

        socket.join(code);
        battleEngine.broadcastLobby(code);

        if (!result.reconnected && result.state.room.status === 'WAITING') {
          try {
            const otherUserIds = (result.state.participants || [])
              .map((p) => p.userId)
              .filter((id) => id && id !== userId);
            if (otherUserIds.length > 0) {
              const notificationService = require('./notificationService');
              notificationService.notifySystemEvent({
                userIds: otherUserIds,
                title: 'Player Joined Quiz Battle',
                message: `${name || 'A student'} joined room ${code}.`,
                type: 'quiz_battle',
                actionText: 'Open Battle',
                actionUrl: '/battle',
                eventKey: `battle_join_${code}_${userId}`,
              });
            }
          } catch {}
        }

        // Reconnect handling during live battle
        const state = result.state;
        if (state.room.status === 'IN_PROGRESS' && state.currentQuestionIndex >= 0) {
          const q = state.questions[state.currentQuestionIndex];
          const participant = state.participants.find((p) => p.userId === userId);
          socket.emit('question_active', {
            questionIndex: state.currentQuestionIndex,
            totalQuestions: state.questions.length,
            question: q.question,
            imageUrl: q.imageUrl || null,
            options: q.shuffledOptions,
            timeLeft: Math.max(0, state.timeLeft),
            timePerQuestion: state.room.timePerQuestion,
            lockedOptionIndex: participant?.answers?.[state.currentQuestionIndex] ?? null,
          });
          if (state.phase === 'reveal' && state.lastRevealedPayload) {
            socket.emit('question_result', state.lastRevealedPayload);
          }
        }
      } catch (err) {
        console.error('[Socket player_join Error]:', err);
        socket.emit('error', { message: 'Failed to join lobby: ' + err.message });
      }
    });

    socket.on('player_ready', async ({ roomCode, userId, isReady }) => {
      try {
        await battleEngine.setReady(roomCode, userId, isReady);
      } catch (err) {
        console.error('[Socket player_ready Error]:', err);
      }
    });

    socket.on('start_game', async ({ roomCode, hostUserId }) => {
      try {
        const result = await battleEngine.startGame(roomCode, hostUserId);
        if (result?.error) socket.emit('error', { message: result.error });
      } catch (err) {
        console.error('[Socket start_game Error]:', err);
        socket.emit('error', { message: 'Failed to start game: ' + err.message });
      }
    });

    socket.on('submit_answer', async ({ roomCode, userId, questionIndex, selectedIndex, timeTaken }) => {
      try {
        const result = battleEngine.submitAnswer(roomCode, userId, questionIndex, selectedIndex, timeTaken);
        if (result?.error) socket.emit('error', { message: result.error });
      } catch (err) {
        console.error('[Socket submit_answer Error]:', err);
        socket.emit('error', { message: 'Failed to submit answer: ' + err.message });
      }
    });

    socket.on('kick_participant', async ({ roomCode, hostUserId, targetUserId }) => {
      try {
        const result = await battleEngine.kickParticipant(roomCode, hostUserId, targetUserId);
        if (result?.error) socket.emit('error', { message: result.error });
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('leave_room', async ({ roomCode, userId }) => {
      try {
        await battleEngine.leaveRoom(roomCode, userId);
        socket.leave(String(roomCode || '').trim().toUpperCase());
      } catch {}
    });

    socket.on('close_room', async ({ roomCode, hostUserId }) => {
      try {
        const result = await battleEngine.closeRoom(roomCode, hostUserId);
        if (result?.error) socket.emit('error', { message: result.error });
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id);
    });
  });
};

module.exports = socketService;

const battleStore = require('./battleStore');

class BattleEngine {
  constructor() {
    this.activeRooms = new Map();
    this.io = null;
  }

  init(io) {
    this.io = io;
  }

  async getOrLoadRoomState(roomCode) {
    const code = String(roomCode || '').trim().toUpperCase();
    if (!code) return null;
    if (this.activeRooms.has(code)) return this.activeRooms.get(code);

    const saved = await battleStore.loadRoomRecord(code);
    if (!saved || !saved.room) return null;

    const restored = {
      room: saved.room,
      questions: saved.questions || [],
      participants: saved.participants || [],
      currentQuestionIndex: -1,
      timer: null,
      reviewTimeout: null,
      timeLeft: saved.room.timePerQuestion || 20,
      answersCount: 0,
      phase: 'waiting', // waiting | question | reveal | ended
      startTime: null,
      questionStartedAt: null,
      lastRevealedPayload: null,
    };
    this.activeRooms.set(code, restored);
    return restored;
  }

  getRoomState(roomCode) {
    return this.activeRooms.get(String(roomCode || '').trim().toUpperCase()) || null;
  }

  getPublicRoomPayload(state) {
    return {
      id: state.room.id,
      code: state.room.code,
      battleName: state.room.battleName,
      hostUserId: state.room.hostUserId,
      hostName: state.room.hostName,
      courseId: state.room.courseId,
      courseTitle: state.room.courseTitle,
      subjectId: state.room.subjectId,
      subjectTitle: state.room.subjectTitle,
      topicIds: state.room.topicIds,
      topicsSummary: state.room.topicsSummary,
      questionType: state.room.questionType,
      questionCount: state.questions.length,
      maxPlayers: state.room.maxPlayers,
      timePerQuestion: state.room.timePerQuestion,
      status: state.room.status,
      participants: state.participants.map((p) => ({
        userId: p.userId,
        name: p.name,
        avatarUrl: p.avatarUrl || '',
        groupNo: p.groupNo || '',
        isHost: p.userId === state.room.hostUserId,
        ready: Boolean(p.ready),
        score: p.score || 0,
        answeredCurrent: p.answers?.[state.currentQuestionIndex] !== undefined,
      })),
    };
  }

  broadcastLobby(roomCode) {
    const state = this.getRoomState(roomCode);
    if (!state || !this.io) return;
    const payload = this.getPublicRoomPayload(state);
    this.io.to(state.room.code).emit('room_lobby_update', payload);
    this.io.to(state.room.code).emit('room_state_update', payload.participants);
  }

  async addParticipant(roomCode, userId, name, socketId, extra = {}) {
    const state = await this.getOrLoadRoomState(roomCode);
    if (!state) return { error: 'Battle room does not exist. Check your code.' };

    const existing = state.participants.find((p) => p.userId === userId);
    if (existing) {
      existing.socketId = socketId || existing.socketId;
      if (name) existing.name = name;
      if (extra.avatarUrl) existing.avatarUrl = extra.avatarUrl;
      return { success: true, reconnected: true, state };
    }

    if (state.room.status === 'CANCELLED') {
      return { error: 'This battle room was closed by the host.' };
    }
    if (state.room.status === 'COMPLETED') {
      return { error: 'This battle has already ended.' };
    }
    if (state.room.status !== 'WAITING') {
      return { error: 'Battle has already started. Late joining is not allowed.' };
    }
    if (state.participants.length >= state.room.maxPlayers) {
      return { error: `Room is full (${state.room.maxPlayers}/${state.room.maxPlayers} participants).` };
    }

    state.participants.push({
      userId,
      name: name || 'Student',
      avatarUrl: extra.avatarUrl || '',
      groupNo: extra.groupNo || '',
      socketId: socketId || null,
      isHost: userId === state.room.hostUserId,
      score: 0,
      ready: userId === state.room.hostUserId,
      finished: false,
      totalTimeMs: 0,
      answers: {},
      answerTimes: {},
    });

    await battleStore.saveRoomRecord({
      room: state.room,
      questions: state.questions,
      participants: state.participants,
    });

    return { success: true, reconnected: false, state };
  }

  async setReady(roomCode, userId, isReady) {
    const state = this.getRoomState(roomCode);
    if (!state) return null;
    const p = state.participants.find((part) => part.userId === userId);
    if (p) p.ready = Boolean(isReady);
    this.broadcastLobby(roomCode);
    return state;
  }

  async kickParticipant(roomCode, hostUserId, targetUserId) {
    const state = await this.getOrLoadRoomState(roomCode);
    if (!state) return { error: 'Room not found' };
    if (state.room.hostUserId !== hostUserId) {
      return { error: 'Only the host can remove participants' };
    }
    if (state.room.status !== 'WAITING') {
      return { error: 'Cannot remove participants after battle has started' };
    }
    if (targetUserId === hostUserId) {
      return { error: 'Host cannot remove themselves; close the room instead' };
    }

    const removed = state.participants.find((p) => p.userId === targetUserId);
    if (!removed) return { error: 'Participant not found in room' };

    state.participants = state.participants.filter((p) => p.userId !== targetUserId);
    await battleStore.saveRoomRecord({
      room: state.room,
      questions: state.questions,
      participants: state.participants,
    });

    if (this.io) {
      if (removed.socketId) {
        this.io.to(removed.socketId).emit('participant_kicked', {
          roomCode: state.room.code,
          reason: 'Removed from battle room by host.',
        });
      }
      this.io.to(state.room.code).emit('participant_kicked_notice', { userId: targetUserId });
    }
    this.broadcastLobby(state.room.code);
    return { success: true, state };
  }

  async leaveRoom(roomCode, userId) {
    const state = await this.getOrLoadRoomState(roomCode);
    if (!state) return { error: 'Room not found' };
    if (state.room.hostUserId === userId && state.room.status === 'WAITING') {
      return this.closeRoom(roomCode, userId);
    }
    if (state.room.status !== 'WAITING') {
      return { error: 'Cannot leave after battle has started' };
    }
    state.participants = state.participants.filter((p) => p.userId !== userId);
    await battleStore.saveRoomRecord({
      room: state.room,
      questions: state.questions,
      participants: state.participants,
    });
    this.broadcastLobby(state.room.code);
    return { success: true };
  }

  async closeRoom(roomCode, hostUserId, isAdminOverride = false) {
    const state = await this.getOrLoadRoomState(roomCode);
    if (!state) return { error: 'Room not found' };
    if (!isAdminOverride && state.room.hostUserId !== hostUserId) {
      return { error: 'Only the host can close this room' };
    }

    if (state.timer) clearInterval(state.timer);
    if (state.reviewTimeout) clearTimeout(state.reviewTimeout);

    state.room.status = 'CANCELLED';
    state.room.endedAt = new Date().toISOString();
    state.phase = 'ended';

    await battleStore.saveRoomRecord({
      room: state.room,
      questions: state.questions,
      participants: state.participants,
    });

    if (this.io) {
      this.io.to(state.room.code).emit('room_closed', {
        roomCode: state.room.code,
        reason: isAdminOverride ? 'Battle terminated by administrator.' : 'Battle room closed by host.',
      });
    }
    this.activeRooms.delete(state.room.code);
    return { success: true };
  }

  async startGame(roomCode, hostUserId) {
    const state = await this.getOrLoadRoomState(roomCode);
    if (!state) return { error: 'Room not found' };
    if (state.room.hostUserId !== hostUserId) {
      return { error: 'Only the host can start the battle' };
    }
    if (state.room.status !== 'WAITING') {
      return { error: 'Battle already started or ended' };
    }
    if (!state.questions || state.questions.length === 0) {
      return { error: 'No questions available in this room' };
    }
    if (state.participants.length < 1) {
      return { error: 'At least 1 participant is required' };
    }

    state.room.status = 'IN_PROGRESS';
    state.room.startedAt = new Date().toISOString();
    state.startTime = Date.now();

    await battleStore.saveRoomRecord({
      room: state.room,
      questions: state.questions,
      participants: state.participants,
    });

    if (this.io) {
      this.io.to(state.room.code).emit('battle_started', this.getPublicRoomPayload(state));
    }

    this.startQuestion(state.room.code, 0);
    return { success: true, state };
  }

  startQuestion(roomCode, questionIndex) {
    const state = this.getRoomState(roomCode);
    if (!state || state.room.status !== 'IN_PROGRESS') return;

    if (state.timer) clearInterval(state.timer);
    if (state.reviewTimeout) clearTimeout(state.reviewTimeout);

    const perQ = Number(state.room.timePerQuestion) || 20;
    state.currentQuestionIndex = questionIndex;
    state.timeLeft = perQ;
    state.answersCount = 0;
    state.phase = 'question';
    state.questionStartedAt = Date.now();
    state.lastRevealedPayload = null;

    const q = state.questions[questionIndex];
    const qPayload = {
      questionIndex,
      totalQuestions: state.questions.length,
      question: q.question,
      imageUrl: q.imageUrl || null,
      options: q.shuffledOptions,
      timeLeft: perQ,
      timePerQuestion: perQ,
    };

    if (this.io) {
      this.io.to(state.room.code).emit('question_active', qPayload);
    }

    state.timer = setInterval(() => {
      state.timeLeft -= 1;
      if (this.io) {
        this.io.to(state.room.code).emit('timer_tick', { timeLeft: Math.max(0, state.timeLeft) });
      }
      if (state.timeLeft <= 0) {
        clearInterval(state.timer);
        this.revealAnswer(state.room.code);
      }
    }, 1000);
  }

  submitAnswer(roomCode, userId, questionIndex, selectedIndex, clientTimeTaken) {
    const state = this.getRoomState(roomCode);
    if (!state) return { error: 'Room not found' };
    if (state.room.status !== 'IN_PROGRESS' || state.phase !== 'question') {
      return { error: 'Question deadline has passed' };
    }
    if (Number(questionIndex) !== state.currentQuestionIndex) {
      return { error: 'Question is no longer active' };
    }
    if (state.timeLeft <= 0) {
      return { error: 'Time expired for this question' };
    }

    const p = state.participants.find((part) => part.userId === userId);
    if (!p) return { error: 'You are not a participant in this room' };
    if (p.answers[questionIndex] !== undefined) {
      return { error: 'Answer already locked for this question' };
    }

    const serverElapsedMs = Math.max(0, Date.now() - (state.questionStartedAt || Date.now()));
    const perQMs = (Number(state.room.timePerQuestion) || 20) * 1000;
    if (serverElapsedMs > perQMs + 1500) {
      return { error: 'Submission rejected after server deadline' };
    }

    p.answers[questionIndex] = Number(selectedIndex);
    p.answerTimes[questionIndex] = serverElapsedMs;
    p.totalTimeMs = (p.totalTimeMs || 0) + serverElapsedMs;
    state.answersCount += 1;

    const q = state.questions[questionIndex];
    const isCorrect = Number(selectedIndex) === q.shuffledCorrectIndex;
    const antiCheatOk = serverElapsedMs >= 300 || (clientTimeTaken >= 300);

    if (isCorrect && antiCheatOk) {
      const basePoints = 100;
      const ratio = Math.max(0, Math.min(1, state.timeLeft / (Number(state.room.timePerQuestion) || 20)));
      const speedBonus = Math.round(ratio * 50);
      p.score += basePoints + speedBonus;
    }

    if (this.io) {
      this.io.to(state.room.code).emit('player_answered', {
        userId,
        answersCount: state.answersCount,
        totalPlayers: state.participants.length,
      });
    }

    const allAnswered = state.participants.every((part) => part.answers[questionIndex] !== undefined);
    if (allAnswered) {
      clearInterval(state.timer);
      this.revealAnswer(state.room.code);
    }

    return { success: true, lockedIndex: Number(selectedIndex) };
  }

  revealAnswer(roomCode) {
    const state = this.getRoomState(roomCode);
    if (!state || state.phase === 'reveal' || state.phase === 'ended') return;

    if (state.timer) clearInterval(state.timer);
    state.phase = 'reveal';

    const qIndex = state.currentQuestionIndex;
    const q = state.questions[qIndex];
    const leaderboard = this.getLeaderboard(state);

    const payload = {
      questionIndex: qIndex,
      correctIndex: q.shuffledCorrectIndex,
      explanation: q.explanation || '',
      leaderboard,
    };
    state.lastRevealedPayload = payload;

    if (this.io) {
      this.io.to(state.room.code).emit('question_result', payload);
    }

    state.reviewTimeout = setTimeout(() => {
      const nextIndex = qIndex + 1;
      if (nextIndex < state.questions.length) {
        this.startQuestion(state.room.code, nextIndex);
      } else {
        this.endGame(state.room.code);
      }
    }, 4500);
  }

  getLeaderboard(state) {
    const totalQ = state.questions.length || 1;
    const currentAsked = Math.max(1, state.currentQuestionIndex + 1);
    return state.participants
      .map((p) => {
        let correctCount = 0;
        let wrongCount = 0;
        state.questions.forEach((q, idx) => {
          if (p.answers[idx] !== undefined) {
            if (p.answers[idx] === q.shuffledCorrectIndex) correctCount++;
            else wrongCount++;
          }
        });
        const answeredCount = Object.keys(p.answers || {}).length;
        const accuracy = Math.round((correctCount / (state.room.status === 'COMPLETED' ? totalQ : currentAsked)) * 100);
        return {
          userId: p.userId,
          name: p.name,
          avatarUrl: p.avatarUrl || '',
          groupNo: p.groupNo || '',
          isHost: p.userId === state.room.hostUserId,
          score: p.score || 0,
          correctAnswers: correctCount,
          wrongAnswers: wrongCount,
          unanswered: Math.max(0, totalQ - answeredCount),
          answersCount: answeredCount,
          accuracy,
          totalTimeMs: p.totalTimeMs || 0,
        };
      })
      .sort((a, b) => (b.score - a.score) || (a.totalTimeMs - b.totalTimeMs))
      .map((row, idx) => ({ ...row, rank: idx + 1 }));
  }

  async endGame(roomCode) {
    const state = this.getRoomState(roomCode);
    if (!state) return;

    if (state.timer) clearInterval(state.timer);
    if (state.reviewTimeout) clearTimeout(state.reviewTimeout);

    state.room.status = 'COMPLETED';
    state.room.endedAt = new Date().toISOString();
    state.phase = 'ended';

    const leaderboard = this.getLeaderboard(state);
    const winner = leaderboard[0] || null;
    let winnerCertificate = null;

    try {
      await battleStore.saveRoomRecord({
        room: state.room,
        questions: state.questions,
        participants: state.participants,
      });

      const totalQuestions = state.questions.length;
      for (const row of leaderboard) {
        await battleStore.appendUserBattleHistory(row.userId, {
          roomCode: state.room.code,
          battleName: state.room.battleName,
          courseTitle: state.room.courseTitle,
          subjectTitle: state.room.subjectTitle,
          topicsSummary: state.room.topicsSummary,
          questionType: state.room.questionType,
          totalQuestions,
          rank: row.rank,
          totalParticipants: leaderboard.length,
          score: row.score,
          correctAnswers: row.correctAnswers,
          wrongAnswers: row.wrongAnswers,
          unanswered: row.unanswered,
          accuracy: row.accuracy,
          totalTimeMs: row.totalTimeMs,
          winnerName: winner?.name || '',
          endedAt: state.room.endedAt,
        });

        try {
          const leaderboardService = require('./leaderboardService');
          await leaderboardService.recordScoreEvent({
            userId: row.userId,
            sourceActivityId: `${state.room.code}:${row.userId}`,
            activityType: 'battle',
            courseId: state.room.courseId || '',
            courseTitle: state.room.courseTitle || '',
            subjectId: state.room.subjectId || '',
            subjectTitle: state.room.subjectTitle || '',
            topicId: state.room.topicsSummary || '',
            correctCount: row.correctAnswers,
            incorrectCount: row.wrongAnswers,
            unansweredCount: row.unanswered,
            totalQuestions,
            rawBattleScore: row.score,
            avgResponseTimeSec: totalQuestions > 0 && row.totalTimeMs > 0 ? Number(((row.totalTimeMs / 1000) / totalQuestions).toFixed(2)) : null,
            completed: true,
          });
        } catch {}
      }

      if (winner) {
        winnerCertificate = await battleStore.issueWinnerCertificate(winner.userId, {
          roomCode: state.room.code,
          battleName: state.room.battleName || `${state.room.subjectTitle} Battle`,
          winnerName: winner.name,
          courseTitle: state.room.courseTitle || '',
          subjectTitle: state.room.subjectTitle || '',
          topicsSummary: state.room.topicsSummary || '',
          score: winner.score,
          correctAnswers: winner.correctAnswers,
          totalQuestions,
          accuracy: winner.accuracy,
          totalParticipants: leaderboard.length,
        });

        // Notify participants via Notification System
        try {
          const notificationService = require('./notificationService');
          await notificationService.notifySystemEvent({
            userIds: leaderboard.map((r) => r.userId),
            title: `Battle Completed: ${winner.name} Won!`,
            message: `${state.room.subjectTitle} (${state.room.code}) finished. ${winner.name} took Rank #1 with ${winner.score} pts.`,
            type: 'quiz_battle',
            actionText: 'View Results',
            actionUrl: '/battle',
            eventKey: `battle_end_${state.room.code}`,
          });
        } catch {}
      }
    } catch (err) {
      console.error(`[Battle ${state.room.code}] Persistence error:`, err.message);
    }

    if (this.io) {
      this.io.to(state.room.code).emit('game_end', {
        leaderboard,
        roomMeta: this.getPublicRoomPayload(state),
        winnerCertificate,
      });
    }

    this.activeRooms.delete(state.room.code);
  }
}

module.exports = new BattleEngine();

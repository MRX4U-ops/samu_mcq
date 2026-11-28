import { create } from 'zustand';
import { io } from 'socket.io-client';
import { supabase } from '../lib/supabase';

const API_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';
const SOCKET_URL = API_URL.replace('/api', '');

async function getAuthHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const useBattleStore = create((set, get) => ({
  socket: null,
  roomCode: null,
  roomMeta: null,
  participants: [],
  status: 'idle', // idle, lobby, live, ended
  leaderboard: [],
  winnerCertificate: null,
  currentIndex: 0,
  activeQuestion: null,
  selectedOptionIndex: null,
  isAnswerLocked: false,
  timeLeft: 20,
  revealedResult: null,
  playerAnswersCount: 0,
  questionStartTime: null,
  isHost: false,
  myUserId: null,
  myUserName: null,
  error: null,

  initSocket: () => {
    const existingSocket = get().socket;
    if (existingSocket?.connected) return;
    if (existingSocket) {
      existingSocket.connect();
      return;
    }

    const socket = io(SOCKET_URL, {
      transports: ['polling', 'websocket'],
      forceNew: true,
    });

    socket.on('connect', () => {
      const { roomCode, myUserId, myUserName } = get();
      if (roomCode && myUserId) {
        socket.emit('player_join', { roomCode, userId: myUserId, name: myUserName });
      }
    });

    socket.on('connect_error', (err) => {
      set({ error: `Real-time connection failed: ${err.message}` });
    });

    socket.on('room_lobby_update', (roomPayload) => {
      const myId = get().myUserId;
      set({
        roomMeta: roomPayload,
        participants: roomPayload.participants || [],
        isHost: roomPayload.hostUserId === myId,
        timeLeft: roomPayload.timePerQuestion || get().timeLeft,
      });
    });

    socket.on('room_state_update', (participants) => {
      set({ participants });
    });

    socket.on('battle_started', (roomPayload) => {
      set({
        status: 'live',
        roomMeta: roomPayload,
        participants: roomPayload.participants || get().participants,
        error: null,
      });
    });

    socket.on('question_active', (data) => {
      const { participants } = get();
      const resetParticipants = participants.map((p) => ({ ...p, answeredCurrent: false }));
      const locked = data.lockedOptionIndex ?? null;
      set({
        status: 'live',
        currentIndex: data.questionIndex,
        participants: resetParticipants,
        activeQuestion: {
          question: data.question,
          imageUrl: data.imageUrl || null,
          options: data.options,
          totalQuestions: data.totalQuestions,
        },
        timeLeft: data.timeLeft,
        selectedOptionIndex: locked,
        isAnswerLocked: locked !== null,
        revealedResult: null,
        playerAnswersCount: 0,
        questionStartTime: Date.now(),
      });
    });

    socket.on('timer_tick', (data) => {
      set({ timeLeft: data.timeLeft });
    });

    socket.on('player_answered', (data) => {
      const { participants } = get();
      const updated = participants.map((p) =>
        p.userId === data.userId ? { ...p, answeredCurrent: true } : p
      );
      set({ playerAnswersCount: data.answersCount, participants: updated });
    });

    socket.on('question_result', (data) => {
      set({
        revealedResult: {
          correctIndex: data.correctIndex,
          explanation: data.explanation,
        },
        participants: data.leaderboard,
        leaderboard: data.leaderboard,
      });
    });

    socket.on('game_end', (data) => {
      set({
        status: 'ended',
        leaderboard: data.leaderboard || [],
        roomMeta: data.roomMeta || get().roomMeta,
        winnerCertificate: data.winnerCertificate || null,
        activeQuestion: null,
      });
    });

    socket.on('participant_kicked', (data) => {
      set({
        status: 'idle',
        roomCode: null,
        roomMeta: null,
        participants: [],
        error: data?.reason || 'You were removed from the battle room by the host.',
      });
    });

    socket.on('room_closed', (data) => {
      set({
        status: 'idle',
        roomCode: null,
        roomMeta: null,
        participants: [],
        activeQuestion: null,
        error: data?.reason || 'Battle room was closed.',
      });
    });

    socket.on('error', (err) => {
      set({ error: err?.message || 'An error occurred' });
    });

    set({ socket });
  },

  connectSocket: () => {
    return new Promise((resolve, reject) => {
      const socket = get().socket;
      if (socket && socket.connected) {
        resolve(socket);
        return;
      }
      if (!socket) get().initSocket();
      else if (!socket.connected) socket.connect();

      const checkSocket = get().socket;
      if (!checkSocket) return reject(new Error('Socket failed'));

      const onConnect = () => { cleanup(); resolve(checkSocket); };
      const onConnectError = (err) => { cleanup(); reject(err); };
      const timeoutId = setTimeout(() => { cleanup(); reject(new Error('Connection timeout')); }, 25000);

      const cleanup = () => {
        clearTimeout(timeoutId);
        checkSocket.off('connect', onConnect);
        checkSocket.off('connect_error', onConnectError);
      };

      checkSocket.on('connect', onConnect);
      checkSocket.on('connect_error', onConnectError);
    });
  },

  createRoom: async (params, userId, name, avatarUrl = '', groupNo = '') => {
    try {
      set({ error: null });
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_URL}/api/battle/create`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...params,
          hostUserId: userId,
          hostName: name,
          hostAvatar: avatarUrl,
          hostGroup: groupNo,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.roomCode) {
        throw new Error(data.error || data.message || 'Failed to create battle room');
      }

      const socket = await get().connectSocket();
      set({
        roomCode: data.roomCode,
        roomMeta: data.room,
        participants: data.room?.participants || [],
        status: 'lobby',
        isHost: true,
        myUserId: userId,
        myUserName: name,
        leaderboard: [],
        winnerCertificate: null,
        error: null,
      });
      socket.emit('player_join', { roomCode: data.roomCode, userId, name, avatarUrl, groupNo });
      return { ok: true, roomCode: data.roomCode };
    } catch (err) {
      set({ error: err.message });
      return { ok: false, error: err.message };
    }
  },

  joinRoom: async (roomCode, userId, name, avatarUrl = '', groupNo = '') => {
    try {
      set({ error: null });
      const cleanCode = String(roomCode || '').trim().toUpperCase();
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_URL}/api/battle/join`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ code: cleanCode, name, avatarUrl, groupNo }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not join battle room');
      }

      const socket = await get().connectSocket();
      set({
        roomCode: cleanCode,
        roomMeta: data.room,
        participants: data.room?.participants || [],
        status: 'lobby',
        isHost: data.room?.hostUserId === userId,
        myUserId: userId,
        myUserName: name,
        leaderboard: [],
        winnerCertificate: null,
        error: null,
      });
      socket.emit('player_join', { roomCode: cleanCode, userId, name, avatarUrl, groupNo });
      return { ok: true };
    } catch (err) {
      set({ error: err.message });
      return { ok: false, error: err.message };
    }
  },

  setReady: (isReady) => {
    const { socket, roomCode, myUserId } = get();
    if (socket && roomCode && myUserId) {
      socket.emit('player_ready', { roomCode, userId: myUserId, isReady });
    }
  },

  startGame: () => {
    const { socket, roomCode, myUserId } = get();
    if (socket && roomCode && myUserId) {
      socket.emit('start_game', { roomCode, hostUserId: myUserId });
    }
  },

  kickParticipant: (targetUserId) => {
    const { socket, roomCode, myUserId } = get();
    if (socket && roomCode && myUserId) {
      socket.emit('kick_participant', { roomCode, hostUserId: myUserId, targetUserId });
    }
  },

  leaveRoom: async () => {
    const { socket, roomCode, myUserId } = get();
    if (socket && roomCode && myUserId) {
      socket.emit('leave_room', { roomCode, userId: myUserId });
    }
    set({ status: 'idle', roomCode: null, roomMeta: null, participants: [], activeQuestion: null, error: null });
  },

  closeRoom: async () => {
    const { socket, roomCode, myUserId } = get();
    if (socket && roomCode && myUserId) {
      socket.emit('close_room', { roomCode, hostUserId: myUserId });
    }
    set({ status: 'idle', roomCode: null, roomMeta: null, participants: [], activeQuestion: null, error: null });
  },

  submitAnswer: (optionIndex) => {
    const { socket, roomCode, myUserId, currentIndex, isAnswerLocked, questionStartTime } = get();
    if (isAnswerLocked) return;
    const timeTaken = Date.now() - (questionStartTime || Date.now());
    set({ selectedOptionIndex: optionIndex, isAnswerLocked: true });
    if (socket && roomCode && myUserId) {
      socket.emit('submit_answer', {
        roomCode,
        userId: myUserId,
        questionIndex: currentIndex,
        selectedIndex: optionIndex,
        timeTaken,
      });
    }
  },

  resetBattle: () => {
    set({
      status: 'idle',
      roomCode: null,
      roomMeta: null,
      participants: [],
      leaderboard: [],
      winnerCertificate: null,
      activeQuestion: null,
      selectedOptionIndex: null,
      isAnswerLocked: false,
      revealedResult: null,
      error: null,
    });
  },

  disconnect: () => {
    const socket = get().socket;
    if (socket) socket.disconnect();
    set({
      socket: null,
      status: 'idle',
      roomCode: null,
      roomMeta: null,
      participants: [],
      activeQuestion: null,
    });
  },
}));

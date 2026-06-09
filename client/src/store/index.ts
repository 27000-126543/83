import { create } from 'zustand';
import type { User, Battle, Trade } from '../types';

interface AppState {
  user: User | null;
  token: string | null;
  activeBattle: Battle | null;
  onlineUsers: string[];
  announcements: any[];
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  setActiveBattle: (battle: Battle | null) => void;
  addAnnouncement: (announcement: any) => void;
  addOnlineUser: (userId: string) => void;
  removeOnlineUser: (userId: string) => void;
  logout: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  activeBattle: null,
  onlineUsers: [],
  announcements: [],

  setUser: (user) => set({ user }),
  setToken: (token) => {
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
    set({ token });
  },
  setActiveBattle: (activeBattle) => set({ activeBattle })),
  addAnnouncement: (announcement) =>
    set((state) => ({
      announcements: [...state.announcements.slice(-19), announcement],
    })),
  addOnlineUser: (userId) =>
    set((state) => ({
      onlineUsers: state.onlineUsers.includes(userId)
        ? state.onlineUsers
        : [...state.onlineUsers, userId],
    })),
  removeOnlineUser: (userId) =>
    set((state) => ({
      onlineUsers: state.onlineUsers.filter((id) => id !== userId),
    })),
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ user: null, token: null, activeBattle: null });
  },
}));

import client from './client';
import type { User, MagicBook, Library, Battle, Trade, DailyEvent, Guild, Report, LeaderboardEntry } from '../types';

export const authAPI = {
  register: (data: { username: string; email: string; password: string }) =>
    client.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    client.post('/auth/login', data),
  logout: () => client.post('/auth/logout'),
  getCurrentUser: () => client.get<User>('/auth/me'),
  updateProfile: (data: any) => client.put('/auth/profile', data),
  changePassword: (data: { oldPassword: string; newPassword: string }) =>
    client.post('/auth/password', data),
};

export const userAPI = {
  getProfile: (userId: string) => client.get<User>(`/users/${userId}`),
  getProgress: () => client.get('/users/progress'),
  getBookStats: () => client.get('/users/books/stats'),
  getOnlineUsers: () => client.get<User[]>('/users/online'),
  searchUsers: (query: string) => client.get<User[]>(`/users/search?q=${query}`),
  upgradeSkill: (skillName: string) => client.post(`/users/skills/${skillName}/upgrade`),
};

export const libraryAPI = {
  create: (data: { name: string; style: string; description: string }) =>
    client.post('/libraries', data),
  getMyLibrary: () => client.get<Library>('/libraries/my'),
  getLibrary: (id: string) => client.get<Library>(`/libraries/${id}`),
  updateLibrary: (id: string, data: any) => client.put(`/libraries/${id}`, data),
  addMember: (id: string, userId: string, role: string) =>
    client.post(`/libraries/${id}/members`, { userId, role }),
  removeMember: (id: string, userId: string) =>
    client.delete(`/libraries/${id}/members/${userId}`),
  addShelf: (id: string, data: { name: string; element?: string }) =>
    client.post(`/libraries/${id}/shelves`, data),
  removeShelf: (id: string, shelfId: string) =>
    client.delete(`/libraries/${id}/shelves/${shelfId}`),
  approveBook: (id: string, bookId: string, approve: boolean) =>
    client.post(`/libraries/${id}/books/approve`, { bookId, approve }),
  approveBorrow: (id: string, borrowId: string, approve: boolean) =>
    client.post(`/libraries/${id}/borrows/approve`, { borrowId, approve }),
  requestBorrow: (id: string, bookId: string) =>
    client.post(`/libraries/${id}/borrows/request`, { bookId }),
  returnBook: (id: string, bookId: string) =>
    client.post(`/libraries/${id}/borrows/return`, { bookId }),
  optimizeShelves: (id: string) => client.post(`/libraries/${id}/optimize`),
  startReading: (id: string, bookId: string) =>
    client.post(`/libraries/${id}/read`, { bookId }),
};

export const bookAPI = {
  create: (data: any) => client.post<MagicBook>('/books', data),
  getBook: (id: string) => client.get<MagicBook>(`/books/${id}`),
  getUserBooks: (userId?: string) =>
    client.get<MagicBook[]>(userId ? `/books/user/${userId}` : '/books/my'),
  getLibraryBooks: (libraryId: string) =>
    client.get<MagicBook[]>(`/books/library/${libraryId}`),
  updateBook: (id: string, data: any) => client.put(`/books/${id}`, data),
  deleteBook: (id: string) => client.delete(`/books/${id}`),
  searchBooks: (query: string) => client.get<MagicBook[]>(`/books/search?q=${query}`),
  synthesizeFragment: (fragmentIds: string[]) =>
    client.post('/books/synthesize', { fragmentIds }),
  markRead: (id: string) => client.post(`/books/${id}/read`),
  getStats: () => client.get('/books/stats'),
};

export const battleAPI = {
  findMatch: (data: { battleType: string; elementPreference?: string[] }) =>
    client.post('/battles/match', data),
  cancelMatch: () => client.post('/battles/match/cancel'),
  submitAnswer: (battleId: string, data: any) =>
    client.post(`/battles/${battleId}/answer`, data),
  useSkill: (battleId: string, skillType: string) =>
    client.post(`/battles/${battleId}/skill`, { skillType }),
  forfeit: (battleId: string) => client.post(`/battles/${battleId}/forfeit`),
  getBattle: (id: string) => client.get<Battle>(`/battles/${id}`),
  getHistory: () => client.get<Battle[]>('/battles/history'),
  getStatus: () => client.get('/battles/status'),
};

export const tradeAPI = {
  getPriceSuggestion: (element: string, rarity: string) =>
    client.get(`/trades/price-suggestion?element=${element}&rarity=${rarity}`),
  createListing: (data: { bookId: string; price: number }) =>
    client.post('/trades', data),
  buy: (tradeId: string) => client.post(`/trades/${tradeId}/buy`),
  cancel: (tradeId: string) => client.delete(`/trades/${tradeId}`),
  getMyTrades: () => client.get<Trade[]>('/trades/my'),
  getActiveTrades: () => client.get<Trade[]>('/trades'),
  getPriceHistory: (element: string, rarity: string) =>
    client.get(`/trades/price-history?element=${element}&rarity=${rarity}`),
};

export const guildAPI = {
  create: (data: { name: string; description: string }) =>
    client.post<Guild>('/guilds', data),
  getMyGuild: () => client.get<Guild>('/guilds/my'),
  getGuild: (id: string) => client.get<Guild>(`/guilds/${id}`),
  updateGuild: (id: string, data: any) => client.put(`/guilds/${id}`, data),
  join: (id: string) => client.post(`/guilds/${id}/join`),
  leave: () => client.post('/guilds/leave'),
  contribute: (data: { type: 'gold' | 'book'; amount: number; bookId?: string }) =>
    client.post('/guilds/contribute', data),
  upgrade: (type: 'jointLibrary' | 'seminarHall') =>
    client.post(`/guilds/upgrade`, { type }),
  startSeminar: (data: { topic: string }) =>
    client.post('/guilds/seminar', data),
  joinSeminar: (sessionId: string) =>
    client.post(`/guilds/seminar/${sessionId}/join`),
  getGuildLibraryBooks: () => client.get('/guilds/library/books'),
  addBookToGuildLibrary: (bookId: string) =>
    client.post('/guilds/library/books', { bookId }),
};

export const dailyAPI = {
  getTodayEvent: () => client.get<DailyEvent>('/daily/today'),
  answerQuestion: (eventId: string, answer: string) =>
    client.post(`/daily/${eventId}/answer`, { answer }),
  helpVisitor: (eventId: string) =>
    client.post(`/daily/${eventId}/help`),
  collectFragment: (eventId: string) =>
    client.post(`/daily/${eventId}/collect`),
  synthesizeFragmentEvent: (eventId: string, fragmentIds: string[]) =>
    client.post(`/daily/${eventId}/synthesize`, { fragmentIds }),
  getHistory: () => client.get<DailyEvent[]>('/daily/history'),
};

export const leaderboardAPI = {
  getPlayerLeaderboard: (type: 'overall' | 'knowledge' | 'competition') =>
    client.get<LeaderboardEntry[]>(`/leaderboard/players/${type}`),
  getGuildLeaderboard: () => client.get<LeaderboardEntry[]>('/leaderboard/guilds'),
  getLibraryLeaderboard: () =>
    client.get<LeaderboardEntry[]>('/leaderboard/libraries'),
  getUserRank: (type: string) => client.get(`/leaderboard/rank/${type}`),
  getTopPlayers: (limit?: number) =>
    client.get<LeaderboardEntry[]>(`/leaderboard/top${limit ? `?limit=${limit}` : ''}`),
};

export const reportAPI = {
  getLatestReport: () => client.get<Report>('/reports/latest'),
  getReportByWeek: (weekNumber: number) =>
    client.get<Report>(`/reports/week/${weekNumber}`),
  exportPDF: (reportId: string) =>
    client.get(`/reports/${reportId}/export/pdf`, { responseType: 'blob' }),
  getStats: (type: string) => client.get(`/reports/stats/${type}`),
  generateReport: () => client.post('/reports/generate'),
};

export type ElementType = 'fire' | 'ice' | 'lightning' | 'earth' | 'wind' | 'light' | 'dark' | 'arcane';

export type RarityType = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type LibraryStyle = 'classic' | 'mystic';

export type MemberRole = 'curator' | 'admin' | 'member';

export type BattleType = 'daily' | 'weekly' | 'ranked' | 'friendly';

export type SkillType = 'speedBoost' | 'interference' | 'criticalHit';

export interface User {
  _id: string;
  username: string;
  email: string;
  avatar: string;
  level: number;
  experience: number;
  reputation: number;
  knowledge: Record<ElementType, number>;
  gold: number;
  points: number;
  skills: Record<SkillType, number>;
  guildId?: string;
  libraryId?: string;
  isOnline: boolean;
  lastActive: string;
  stats: {
    totalBooks: number;
    battlesWon: number;
    battlesLost: number;
    currentStreak: number;
    knowledgeAccumulated: number;
  };
}

export interface MagicBook {
  _id: string;
  title: string;
  author: string;
  element: ElementType;
  rarity: RarityType;
  knowledgeValue: number;
  pages: number;
  readingTime: number;
  description: string;
  isFragment: boolean;
  fragmentPieces?: number;
  fragmentRequired?: number;
  fragments?: string[];
  ownerId: string;
  libraryId?: string;
  shelfId?: string;
  isBorrowed: boolean;
  borrowedBy?: string;
  borrowedAt?: string;
  returnBy?: string;
  createdAt: string;
}

export interface Library {
  _id: string;
  name: string;
  ownerId: string;
  style: LibraryStyle;
  description: string;
  knowledgePerSecond: number;
  readingEfficiency: number;
  rating: number;
  totalBooks: number;
  totalKnowledge: number;
  shelves: Shelf[];
  members: LibraryMember[];
  pendingBooks: PendingBook[];
  pendingBorrows: PendingBorrow[];
  createdAt: string;
}

export interface Shelf {
  id: string;
  name: string;
  element?: ElementType;
  books: string[];
  capacity: number;
  bonus: number;
}

export interface LibraryMember {
  userId: string;
  username: string;
  role: MemberRole;
  joinedAt: string;
}

export interface PendingBook {
  bookId: string;
  submittedBy: string;
  submittedAt: string;
}

export interface PendingBorrow {
  bookId: string;
  requestedBy: string;
  requestedAt: string;
}

export interface Battle {
  battleId: string;
  player1: PlayerState;
  player2: PlayerState;
  questions: Question[];
  currentQuestionIndex: number;
  status: 'waiting' | 'matching' | 'in_progress' | 'completed';
  type: BattleType;
  duration: number;
  startTime?: string;
  winner?: string;
}

export interface PlayerState {
  userId: string;
  username: string;
  avatar: string;
  score: number;
  combo: number;
  correctAnswers: number;
  totalAnswers: number;
  skills: Record<SkillType, { used: boolean; cooldown: number }>;
  buffs: Buff[];
  debuffs: Debuff[];
}

export interface Question {
  id: string;
  element: ElementType;
  question: string;
  options: string[];
  difficulty: number;
}

export interface Buff {
  type: string;
  duration: number;
  value: number;
}

export interface Debuff {
  type: string;
  duration: number;
  value: number;
}

export interface Trade {
  _id: string;
  sellerId: string;
  buyerId?: string;
  bookId: string;
  price: number;
  status: 'active' | 'completed' | 'cancelled';
  createdAt: string;
  completedAt?: string;
}

export interface DailyEvent {
  _id: string;
  userId: string;
  type: 'question' | 'visitor' | 'fragment';
  status: 'pending' | 'completed' | 'failed';
  question?: Question;
  fragment?: {
    bookTitle: string;
    element: ElementType;
    currentPieces: number;
    requiredPieces: number;
  };
  visitor?: {
    name: string;
    request: string;
    reward: {
      gold: number;
      reputation: number;
    };
  };
  createdAt: string;
  rewardClaimed: boolean;
}

export interface Guild {
  _id: string;
  name: string;
  leaderId: string;
  description: string;
  level: number;
  experience: number;
  members: GuildMember[];
  jointLibrary: JointLibrary;
  seminarHall: SeminarHall;
  contributions: Contribution[];
  createdAt: string;
}

export interface GuildMember {
  userId: string;
  username: string;
  role: 'leader' | 'officer' | 'member';
  joinedAt: string;
  totalContribution: number;
}

export interface JointLibrary {
  level: number;
  books: string[];
  capacity: number;
  bonus: number;
}

export interface SeminarHall {
  level: number;
  bonus: number;
  sessions: SeminarSession[];
}

export interface SeminarSession {
  id: string;
  topic: string;
  hostId: string;
  startTime: string;
  participants: string[];
}

export interface Contribution {
  userId: string;
  type: 'gold' | 'book';
  amount: number;
  timestamp: string;
}

export interface Report {
  _id: string;
  weekNumber: number;
  startDate: string;
  endDate: string;
  userGrowth: {
    totalUsers: number;
    newUsers: number;
    activeUsers: number;
  };
  elementHeatmap: Record<ElementType, number>;
  borrowCurve: {
    date: string;
    count: number;
  }[];
  competitionStats: {
    totalBattles: number;
    winRates: Record<ElementType, number>;
  };
  tradeStats: {
    totalTrades: number;
    volume: number;
    topBooks: string[];
  };
  guildStats: {
    totalGuilds: number;
    topGuilds: string[];
  };
  knowledgeArchitecture: {
    total: number;
    byRarity: Record<RarityType, number>;
  };
  systemPerformance: {
    avgResponseTime: number;
    peakConcurrent: number;
    errorRate: number;
  };
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatar: string;
  value: number;
  libraryId?: string;
  libraryName?: string;
  change: number;
}

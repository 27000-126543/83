import { Schema, model, Document } from 'mongoose';

export interface IWeeklyReport extends Document {
  reportId: string;
  weekNumber: number;
  year: number;
  startDate: Date;
  endDate: Date;
  
  elementHeatmap: {
    element: string;
    bookCount: number;
    borrowCount: number;
    readCount: number;
    knowledgeGained: number;
  }[];
  
  borrowCurve: {
    date: Date;
    borrows: number;
    returns: number;
    newBooks: number;
    activeUsers: number;
  }[];
  
  competitionStats: {
    totalBattles: number;
    totalParticipants: number;
    averageDuration: number;
    winRates: Record<string, number>;
    elementPopularity: Record<string, number>;
  };
  
  tradeStats: {
    totalTrades: number;
    totalVolume: number;
    averagePrices: Record<string, number>;
    topTradedBooks: {
      bookTitle: string;
      element: string;
      rarity: string;
      tradeCount: number;
      averagePrice: number;
    }[];
  };
  
  guildStats: {
    totalGuilds: number;
    activeGuilds: number;
    topGuilds: {
      guildId: Schema.Types.ObjectId;
      guildName: string;
      knowledge: number;
      members: number;
    }[];
  };
  
  userGrowth: {
    newUsers: number;
    activeUsers: number;
    retentionRate: number;
    averageSessionDuration: number;
  };
  
  systemPerformance: {
    averageResponseTime: number;
    peakConcurrentUsers: number;
    totalRequests: number;
    errorRate: number;
  };
  
  generatedAt: Date;
}

const WeeklyReportSchema = new Schema<IWeeklyReport>({
  reportId: {
    type: String,
    required: true,
    unique: true,
  },
  weekNumber: {
    type: Number,
    required: true,
    min: 1,
    max: 53,
  },
  year: {
    type: Number,
    required: true,
  },
  startDate: {
    type: Date,
    required: true,
  },
  endDate: {
    type: Date,
    required: true,
  },
  elementHeatmap: [{
    element: { type: String, required: true },
    bookCount: { type: Number, default: 0 },
    borrowCount: { type: Number, default: 0 },
    readCount: { type: Number, default: 0 },
    knowledgeGained: { type: Number, default: 0 },
  }],
  borrowCurve: [{
    date: { type: Date, required: true },
    borrows: { type: Number, default: 0 },
    returns: { type: Number, default: 0 },
    newBooks: { type: Number, default: 0 },
    activeUsers: { type: Number, default: 0 },
  }],
  competitionStats: {
    totalBattles: { type: Number, default: 0 },
    totalParticipants: { type: Number, default: 0 },
    averageDuration: { type: Number, default: 0 },
    winRates: { type: Map, of: Number, default: {} },
    elementPopularity: { type: Map, of: Number, default: {} },
  },
  tradeStats: {
    totalTrades: { type: Number, default: 0 },
    totalVolume: { type: Number, default: 0 },
    averagePrices: { type: Map, of: Number, default: {} },
    topTradedBooks: [{
      bookTitle: { type: String, required: true },
      element: { type: String, required: true },
      rarity: { type: String, required: true },
      tradeCount: { type: Number, default: 0 },
      averagePrice: { type: Number, default: 0 },
    }],
  },
  guildStats: {
    totalGuilds: { type: Number, default: 0 },
    activeGuilds: { type: Number, default: 0 },
    topGuilds: [{
      guildId: { type: Schema.Types.ObjectId, ref: 'Guild', required: true },
      guildName: { type: String, required: true },
      knowledge: { type: Number, default: 0 },
      members: { type: Number, default: 0 },
    }],
  },
  userGrowth: {
    newUsers: { type: Number, default: 0 },
    activeUsers: { type: Number, default: 0 },
    retentionRate: { type: Number, default: 0 },
    averageSessionDuration: { type: Number, default: 0 },
  },
  systemPerformance: {
    averageResponseTime: { type: Number, default: 0 },
    peakConcurrentUsers: { type: Number, default: 0 },
    totalRequests: { type: Number, default: 0 },
    errorRate: { type: Number, default: 0 },
  },
  generatedAt: {
    type: Date,
    default: Date.now,
  },
});

WeeklyReportSchema.index({ reportId: 1 });
WeeklyReportSchema.index({ year: 1, weekNumber: 1 });
WeeklyReportSchema.index({ startDate: -1, endDate: -1 });
WeeklyReportSchema.index({ generatedAt: -1 });

export default model<IWeeklyReport>('WeeklyReport', WeeklyReportSchema);

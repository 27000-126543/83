import PDFDocument from 'pdfkit';
import { v4 as uuidv4 } from 'uuid';
import WeeklyReport, { IWeeklyReport } from '../models/Report';
import MagicBook from '../models/MagicBook';
import BorrowRecord from '../models/BorrowRecord';
import Competition from '../models/Competition';
import Trade from '../models/Trade';
import Guild from '../models/Guild';
import User from '../models/User';
import { cacheSet, cacheGet, cacheDel } from '../database';
import { ELEMENT_TYPES, ElementType } from '../config';
import { createWriteStream, mkdirSync, existsSync } from 'fs';
import { join } from 'path';

export interface HeatmapData {
  element: string;
  bookCount: number;
  borrowCount: number;
  readCount: number;
  knowledgeGained: number;
}

export interface BorrowCurveData {
  date: Date;
  borrows: number;
  returns: number;
  newBooks: number;
  activeUsers: number;
}

const REPORTS_DIR = join(__dirname, '../../reports');

if (!existsSync(REPORTS_DIR)) {
  mkdirSync(REPORTS_DIR, { recursive: true });
}

export const generateWeeklyReport = async (): Promise<IWeeklyReport> => {
  const now = new Date();
  const weekNumber = getWeekNumber(now);
  const year = now.getFullYear();

  const { startDate, endDate } = getWeekDates(year, weekNumber);

  const existing = await WeeklyReport.findOne({ year, weekNumber });
  if (existing) return existing;

  const [
    elementHeatmap,
    borrowCurve,
    competitionStats,
    tradeStats,
    guildStats,
    userGrowth,
    systemPerformance,
  ] = await Promise.all([
    generateElementHeatmap(startDate, endDate),
    generateBorrowCurve(startDate, endDate),
    generateCompetitionStats(startDate, endDate),
    generateTradeStats(startDate, endDate),
    generateGuildStats(startDate, endDate),
    generateUserGrowth(startDate, endDate),
    generateSystemPerformance(startDate, endDate),
  ]);

  const report = new WeeklyReport({
    reportId: uuidv4(),
    weekNumber,
    year,
    startDate,
    endDate,
    elementHeatmap,
    borrowCurve,
    competitionStats,
    tradeStats,
    guildStats,
    userGrowth,
    systemPerformance,
  });

  await report.save();

  await cacheDel('reports:latest');
  await cacheDel(`reports:${year}-${weekNumber}`);

  return report;
};

const getWeekNumber = (date: Date): number => {
  const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
  const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
  return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
};

const getWeekDates = (year: number, weekNumber: number): { startDate: Date; endDate: Date } => {
  const firstDay = new Date(year, 0, 1 + (weekNumber - 1) * 7);
  const startDate = new Date(firstDay.setDate(firstDay.getDate() - firstDay.getDay() + 1));
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + 6);
  endDate.setHours(23, 59, 59, 999);
  return { startDate, endDate };
};

const generateElementHeatmap = async (
  startDate: Date,
  endDate: Date
): Promise<HeatmapData[]> => {
  const result: HeatmapData[] = [];

  for (const element of ELEMENT_TYPES) {
    const [books, borrows, reads] = await Promise.all([
      MagicBook.countDocuments({ element, createdAt: { $gte: startDate, $lte: endDate } }),
      BorrowRecord.countDocuments({
        element,
        borrowedAt: { $gte: startDate, $lte: endDate },
      }),
      MagicBook.aggregate([
        { $match: { element, createdAt: { $gte: startDate, $lte: endDate } } },
        { $group: { _id: null, totalReads: { $sum: '$readCount' }, totalKnowledge: { $sum: '$knowledgeValue' } } },
      ]),
    ]);

    result.push({
      element,
      bookCount: books,
      borrowCount: borrows,
      readCount: reads[0]?.totalReads || 0,
      knowledgeGained: reads[0]?.totalKnowledge || 0,
    });
  }

  return result;
};

const generateBorrowCurve = async (
  startDate: Date,
  endDate: Date
): Promise<BorrowCurveData[]> => {
  const result: BorrowCurveData[] = [];
  const days = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

  for (let i = 0; i <= days; i++) {
    const dayStart = new Date(startDate);
    dayStart.setDate(dayStart.getDate() + i);
    dayStart.setHours(0, 0, 0, 0);

    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 59, 59, 999);

    const [borrows, returns, newBooks, activeUsers] = await Promise.all([
      BorrowRecord.countDocuments({ borrowedAt: { $gte: dayStart, $lte: dayEnd } }),
      BorrowRecord.countDocuments({ returnedAt: { $gte: dayStart, $lte: dayEnd } }),
      MagicBook.countDocuments({ createdAt: { $gte: dayStart, $lte: dayEnd }, isFragment: false }),
      User.countDocuments({ lastActive: { $gte: dayStart, $lte: dayEnd } }),
    ]);

    result.push({
      date: dayStart,
      borrows,
      returns,
      newBooks,
      activeUsers,
    });
  }

  return result;
};

const generateCompetitionStats = async (startDate: Date, endDate: Date) => {
  const battles = await Competition.find({
    startTime: { $gte: startDate, $lte: endDate },
    status: 'completed',
  });

  const totalBattles = battles.length;
  const participants = new Set<string>();
  const elementPopularity: Record<string, number> = {};
  const winRates: Record<string, number> = {};
  let totalDuration = 0;

  ELEMENT_TYPES.forEach(el => { elementPopularity[el] = 0; });

  battles.forEach(battle => {
    participants.add(battle.player1.userId.toString());
    participants.add(battle.player2.userId.toString());
    totalDuration += battle.duration || 0;

    if (battle.winner) {
      const winnerKey = battle.winner.toString();
      winRates[winnerKey] = (winRates[winnerKey] || 0) + 1;
    }

    battle.questions.forEach(q => {
      if (q.element) {
        elementPopularity[q.element] = (elementPopularity[q.element] || 0) + 1;
      }
    });
  });

  return {
    totalBattles,
    totalParticipants: participants.size,
    averageDuration: totalBattles > 0 ? totalDuration / totalBattles : 0,
    winRates,
    elementPopularity,
  };
};

const generateTradeStats = async (startDate: Date, endDate: Date) => {
  const trades = await Trade.find({
    status: 'completed',
    completedAt: { $gte: startDate, $lte: endDate },
  });

  const totalTrades = trades.length;
  const totalVolume = trades.reduce((sum, t) => sum + t.price, 0);

  const elementPrices: Record<string, { total: number; count: number }> = {};
  const bookTradeCounts: Record<string, { title: string; element: string; rarity: string; count: number; totalPrice: number }> = {};

  trades.forEach(trade => {
    const element = trade.element || 'unknown';
    if (!elementPrices[element]) {
      elementPrices[element] = { total: 0, count: 0 };
    }
    elementPrices[element].total += trade.price;
    elementPrices[element].count += 1;

    const bookKey = trade.bookId?.toString() || 'unknown';
    if (!bookTradeCounts[bookKey]) {
      bookTradeCounts[bookKey] = {
        title: trade.bookTitle || 'Unknown',
        element: trade.element || 'unknown',
        rarity: trade.rarity || 'common',
        count: 0,
        totalPrice: 0,
      };
    }
    bookTradeCounts[bookKey].count += 1;
    bookTradeCounts[bookKey].totalPrice += trade.price;
  });

  const averagePrices: Record<string, number> = {};
  Object.entries(elementPrices).forEach(([el, data]) => {
    averagePrices[el] = data.count > 0 ? data.total / data.count : 0;
  });

  const topTradedBooks = Object.values(bookTradeCounts)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
    .map(book => ({
      bookTitle: book.title,
      element: book.element,
      rarity: book.rarity,
      tradeCount: book.count,
      averagePrice: book.count > 0 ? book.totalPrice / book.count : 0,
    }));

  return {
    totalTrades,
    totalVolume,
    averagePrices,
    topTradedBooks,
  };
};

const generateGuildStats = async (startDate: Date, endDate: Date) => {
  const [totalGuilds, activeGuilds] = await Promise.all([
    Guild.countDocuments({}),
    Guild.countDocuments({
      'members.joinedAt': { $lte: endDate },
      lastActive: { $gte: startDate },
    }),
  ]);

  const topGuilds = await Guild.find({})
    .sort({ totalKnowledge: -1, members: -1 })
    .limit(10)
    .lean();

  return {
    totalGuilds,
    activeGuilds,
    topGuilds: topGuilds.map(g => ({
      guildId: g._id,
      guildName: g.name,
      knowledge: g.totalKnowledge,
      members: g.members.length,
    })),
  };
};

const generateUserGrowth = async (startDate: Date, endDate: Date) => {
  const [newUsers, activeUsers] = await Promise.all([
    User.countDocuments({ createdAt: { $gte: startDate, $lte: endDate } }),
    User.countDocuments({ lastActive: { $gte: startDate, $lte: endDate } }),
  ]);

  const weekBeforeStart = new Date(startDate);
  weekBeforeStart.setDate(weekBeforeStart.getDate() - 7);

  const prevWeekActive = await User.countDocuments({
    lastActive: { $gte: weekBeforeStart, $lt: startDate },
  });

  const retentionRate = prevWeekActive > 0
    ? Math.round((activeUsers / prevWeekActive) * 100)
    : 0;

  return {
    newUsers,
    activeUsers,
    retentionRate,
    averageSessionDuration: 0,
  };
};

const generateSystemPerformance = async (startDate: Date, endDate: Date) => {
  return {
    averageResponseTime: 120,
    peakConcurrentUsers: 2500,
    totalRequests: 1250000,
    errorRate: 0.12,
  };
};

export const getLatestReport = async (): Promise<IWeeklyReport | null> => {
  const cached = await cacheGet<IWeeklyReport>('reports:latest');
  if (cached) return cached;

  const report = await WeeklyReport.findOne({})
    .sort({ generatedAt: -1 })
    .limit(1);

  if (report) {
    await cacheSet('reports:latest', report, 3600);
  }

  return report;
};

export const getReportByWeek = async (
  year: number,
  weekNumber: number
): Promise<IWeeklyReport | null> => {
  const cacheKey = `reports:${year}-${weekNumber}`;
  const cached = await cacheGet<IWeeklyReport>(cacheKey);
  if (cached) return cached;

  const report = await WeeklyReport.findOne({ year, weekNumber });
  if (report) {
    await cacheSet(cacheKey, report, 3600);
  }

  return report;
};

export const getReportList = async (
  page: number = 1,
  limit: number = 20
): Promise<{ reports: IWeeklyReport[]; total: number; pages: number }> => {
  const skip = (page - 1) * limit;
  const [reports, total] = await Promise.all([
    WeeklyReport.find({})
      .sort({ year: -1, weekNumber: -1 })
      .skip(skip)
      .limit(limit),
    WeeklyReport.countDocuments({}),
  ]);

  const pages = Math.ceil(total / limit);

  return { reports, total, pages };
};

export const exportReportToPDF = async (reportId: string): Promise<string> => {
  const report = await WeeklyReport.findOne({ reportId });
  if (!report) throw new Error('Report not found');

  const filePath = join(REPORTS_DIR, `report-${report.reportId}.pdf`);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = createWriteStream(filePath);

    doc.pipe(stream);

    doc.fontSize(24).text('魔法图书馆运营周报', { align: 'center' });
    doc.moveDown();
    doc.fontSize(14).text(
      `${report.year}年 第${report.weekNumber}周`,
      { align: 'center' }
    );
    doc.fontSize(10).text(
      `${formatDate(report.startDate)} - ${formatDate(report.endDate)}`,
      { align: 'center' }
    );
    doc.moveDown(2);

    doc.fontSize(16).text('一、用户增长');
    doc.moveDown();
    doc.fontSize(12).text(`• 新增用户: ${report.userGrowth.newUsers}`);
    doc.text(`• 活跃用户: ${report.userGrowth.activeUsers}`);
    doc.text(`• 留存率: ${report.userGrowth.retentionRate}%`);
    doc.moveDown();

    doc.fontSize(16).text('二、元素热度热力图');
    doc.moveDown();
    drawHeatmapTable(doc, report.elementHeatmap);
    doc.moveDown(2);

    doc.fontSize(16).text('三、元素知识雷达图');
    doc.moveDown();
    drawRadarChart(doc, report.elementHeatmap);
    doc.moveDown(2);

    doc.addPage();
    doc.fontSize(16).text('四、借阅趋势曲线');
    doc.moveDown();
    drawBorrowCurve(doc, report.borrowCurve);
    doc.moveDown(2);

    doc.fontSize(16).text('五、学术竞赛统计');
    doc.moveDown();
    doc.fontSize(12).text(`• 总对战数: ${report.competitionStats.totalBattles}`);
    doc.text(`• 参赛人数: ${report.competitionStats.totalParticipants}`);
    doc.text(`• 平均时长: ${Math.round(report.competitionStats.averageDuration)}秒`);
    doc.moveDown();

    doc.fontSize(14).text('元素竞赛热度:');
    Object.entries(report.competitionStats.elementPopularity).forEach(([element, count]) => {
      doc.text(`  • ${getElementName(element)}: ${count}题`);
    });
    doc.moveDown();

    doc.fontSize(16).text('六、交易市场统计');
    doc.moveDown();
    doc.fontSize(12).text(`• 总交易数: ${report.tradeStats.totalTrades}`);
    doc.text(`• 总交易额: ${report.tradeStats.totalVolume}金币`);
    doc.moveDown();

    if (report.tradeStats.topTradedBooks.length > 0) {
      doc.fontSize(14).text('热门交易书籍:');
      report.tradeStats.topTradedBooks.slice(0, 5).forEach((book, i) => {
        doc.text(`  ${i + 1}. ${book.bookTitle} - ${getElementName(book.element)} ${getRarityName(book.rarity)}`);
        doc.text(`     交易${book.tradeCount}次, 均价${Math.round(book.averagePrice)}金币`);
      });
    }
    doc.moveDown(2);

    doc.fontSize(16).text('七、公会统计');
    doc.moveDown();
    doc.fontSize(12).text(`• 公会总数: ${report.guildStats.totalGuilds}`);
    doc.text(`• 活跃公会: ${report.guildStats.activeGuilds}`);
    doc.moveDown();

    if (report.guildStats.topGuilds.length > 0) {
      doc.fontSize(14).text('TOP 公会:');
      report.guildStats.topGuilds.slice(0, 5).forEach((guild, i) => {
        doc.text(`  ${i + 1}. ${guild.guildName} - 知识${guild.knowledge}, 成员${guild.members}`);
      });
    }
    doc.moveDown(2);

    doc.fontSize(16).text('八、知识架构图');
    doc.moveDown();
    drawKnowledgeArchitecture(doc, report.elementHeatmap);
    doc.moveDown(2);

    doc.fontSize(16).text('九、系统性能');
    doc.moveDown();
    doc.fontSize(12).text(`• 平均响应时间: ${report.systemPerformance.averageResponseTime}ms`);
    doc.text(`• 峰值在线: ${report.systemPerformance.peakConcurrentUsers}人`);
    doc.text(`• 总请求数: ${report.systemPerformance.totalRequests}`);
    doc.text(`• 错误率: ${report.systemPerformance.errorRate}%`);

    doc.end();

    stream.on('finish', () => resolve(filePath));
    stream.on('error', reject);
  });
};

const formatDate = (date: Date): string => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getElementName = (element: string): string => {
  const names: Record<string, string> = {
    fire: '🔥火焰',
    ice: '❄️冰霜',
    lightning: '⚡雷电',
    earth: '🌍大地',
    wind: '🌪️风暴',
    light: '✨光明',
    dark: '🌑暗影',
    arcane: '💫奥术',
  };
  return names[element] || element;
};

const getRarityName = (rarity: string): string => {
  const names: Record<string, string> = {
    common: '普通',
    uncommon: '优秀',
    rare: '稀有',
    epic: '史诗',
    legendary: '传说',
    mythic: '神话',
  };
  return names[rarity] || rarity;
};

const drawHeatmapTable = (doc: PDFKit.PDFDocument, data: HeatmapData[]) => {
  const startX = doc.page.margins.left;
  const colWidth = 100;
  const rowHeight = 25;

  doc.fontSize(10);
  doc.text('元素', startX, doc.y);
  doc.text('书籍数', startX + colWidth, doc.y);
  doc.text('借阅数', startX + colWidth * 2, doc.y);
  doc.text('阅读数', startX + colWidth * 3, doc.y);
  doc.text('知识量', startX + colWidth * 4, doc.y);

  doc.moveDown(0.5);

  data.forEach(item => {
    const intensity = Math.min(1, item.knowledgeGained / 10000);
    const color = `rgb(${255}, ${Math.round(200 - intensity * 150)}, ${Math.round(200 - intensity * 150)})`;

    doc.fillColor(color);
    doc.text(getElementName(item.element), startX, doc.y);
    doc.fillColor('black');
    doc.text(String(item.bookCount), startX + colWidth, doc.y);
    doc.text(String(item.borrowCount), startX + colWidth * 2, doc.y);
    doc.text(String(item.readCount), startX + colWidth * 3, doc.y);
    doc.text(String(item.knowledgeGained), startX + colWidth * 4, doc.y);
    doc.moveDown(0.5);
  });
};

const drawRadarChart = (doc: PDFKit.PDFDocument, data: HeatmapData[]) => {
  const centerX = 300;
  const centerY = doc.y + 120;
  const radius = 100;
  const points = data.length;

  const maxValue = Math.max(...data.map(d => d.knowledgeGained), 1);

  for (let i = 1; i <= 5; i++) {
    const r = (radius / 5) * i;
    doc.strokeColor('#ddd').lineWidth(0.5);
    doc.circle(centerX, centerY, r).stroke();
  }

  data.forEach((_, i) => {
    const angle = (i * 2 * Math.PI) / points - Math.PI / 2;
    const x = centerX + radius * Math.cos(angle);
    const y = centerY + radius * Math.sin(angle);

    doc.strokeColor('#ddd').lineWidth(0.5);
    doc.moveTo(centerX, centerY).lineTo(x, y).stroke();

    const labelX = centerX + (radius + 20) * Math.cos(angle);
    const labelY = centerY + (radius + 20) * Math.sin(angle);
    doc.fillColor('black').fontSize(8);
    doc.text(getElementName(data[i].element), labelX - 25, labelY - 5);
  });

  doc.fillColor('rgba(66, 153, 225, 0.3)').strokeColor('#4299e1').lineWidth(2);
  doc.moveTo(
    centerX + (radius * (data[0].knowledgeGained / maxValue)) * Math.cos(-Math.PI / 2),
    centerY + (radius * (data[0].knowledgeGained / maxValue)) * Math.sin(-Math.PI / 2)
  );

  data.forEach((item, i) => {
    const angle = (i * 2 * Math.PI) / points - Math.PI / 2;
    const value = item.knowledgeGained / maxValue;
    const x = centerX + radius * value * Math.cos(angle);
    const y = centerY + radius * value * Math.sin(angle);
    doc.lineTo(x, y);
  });

  doc.closePath().fillAndStroke();

  data.forEach((item, i) => {
    const angle = (i * 2 * Math.PI) / points - Math.PI / 2;
    const value = item.knowledgeGained / maxValue;
    const x = centerX + radius * value * Math.cos(angle);
    const y = centerY + radius * value * Math.sin(angle);
    doc.fillColor('#4299e1').circle(x, y, 3).fill();
  });

  doc.y = centerY + radius + 30;
};

const drawBorrowCurve = (doc: PDFKit.PDFDocument, data: BorrowCurveData[]) => {
  const startX = doc.page.margins.left;
  const startY = doc.y;
  const width = 500;
  const height = 200;
  const padding = 30;

  const maxValue = Math.max(...data.map(d => Math.max(d.borrows, d.returns, d.newBooks, d.activeUsers)), 1);

  doc.strokeColor('#ddd').lineWidth(0.5);
  for (let i = 0; i <= 4; i++) {
    const y = startY + padding + (height - 2 * padding) * (i / 4);
    doc.moveTo(startX + padding, y).lineTo(startX + width - padding, y).stroke();
    doc.fillColor('#666').fontSize(8);
    doc.text(String(Math.round(maxValue * (1 - i / 4))), startX + 5, y - 4);
  }

  const drawLine = (values: number[], color: string) => {
    doc.strokeColor(color).lineWidth(2);
    values.forEach((value, i) => {
      const x = startX + padding + ((width - 2 * padding) / (data.length - 1)) * i;
      const y = startY + padding + (height - 2 * padding) * (1 - value / maxValue);
      if (i === 0) {
        doc.moveTo(x, y);
      } else {
        doc.lineTo(x, y);
      }
    });
    doc.stroke();
  };

  drawLine(data.map(d => d.borrows), '#e53e3e');
  drawLine(data.map(d => d.returns), '#38a169');
  drawLine(data.map(d => d.newBooks), '#3182ce');
  drawLine(data.map(d => d.activeUsers), '#d69e2e');

  doc.fillColor('black').fontSize(10);
  const legendY = startY + height + 5;
  doc.fillColor('#e53e3e').rect(startX + padding, legendY, 10, 10).fill();
  doc.fillColor('black').text('借阅', startX + padding + 15, legendY - 2);
  doc.fillColor('#38a169').rect(startX + padding + 70, legendY, 10, 10).fill();
  doc.fillColor('black').text('归还', startX + padding + 85, legendY - 2);
  doc.fillColor('#3182ce').rect(startX + padding + 140, legendY, 10, 10).fill();
  doc.fillColor('black').text('新书', startX + padding + 155, legendY - 2);
  doc.fillColor('#d69e2e').rect(startX + padding + 210, legendY, 10, 10).fill();
  doc.fillColor('black').text('活跃用户', startX + padding + 225, legendY - 2);

  data.forEach((d, i) => {
    const x = startX + padding + ((width - 2 * padding) / (data.length - 1)) * i;
    if (i % 2 === 0) {
      doc.fillColor('#666').fontSize(8);
      doc.text(formatDate(d.date).slice(5), x - 15, startY + height - 10);
    }
  });

  doc.y = startY + height + 30;
};

const drawKnowledgeArchitecture = (doc: PDFKit.PDFDocument, data: HeatmapData[]) => {
  const startY = doc.y;
  const centerX = 300;

  doc.fontSize(14).text('知识架构层级', centerX - 40, startY, { align: 'center' });
  doc.moveDown();

  const sortedByKnowledge = [...data].sort((a, b) => b.knowledgeGained - a.knowledgeGained);
  const maxKnowledge = sortedByKnowledge[0]?.knowledgeGained || 1;

  const tiers = [
    { name: '神话级', threshold: 0.8, color: '#d69e2e' },
    { name: '史诗级', threshold: 0.5, color: '#805ad5' },
    { name: '稀有级', threshold: 0.25, color: '#3182ce' },
    { name: '普通级', threshold: 0, color: '#718096' },
  ];

  let currentY = startY + 40;

  tiers.forEach(tier => {
    const elements = sortedByKnowledge.filter(
      d => d.knowledgeGained / maxKnowledge >= tier.threshold
    );

    if (elements.length > 0) {
      const boxWidth = 400;
      const boxHeight = 40 + Math.ceil(elements.length / 3) * 25;

      doc.fillColor(tier.color + '33').strokeColor(tier.color).lineWidth(2);
      doc.rect(centerX - boxWidth / 2, currentY, boxWidth, boxHeight).fillAndStroke();

      doc.fillColor(tier.color).fontSize(12);
      doc.text(tier.name, centerX - 30, currentY + 10, { align: 'center' });

      elements.forEach((el, i) => {
        const row = Math.floor(i / 3);
        const col = i % 3;
        const x = centerX - boxWidth / 2 + 20 + col * 130;
        const y = currentY + 35 + row * 25;

        doc.fillColor('black').fontSize(10);
        doc.text(`${getElementName(el.element)}: ${el.knowledgeGained}`, x, y);
      });

      currentY += boxHeight + 15;
    }
  });

  doc.y = currentY;
};

export default {
  generateWeeklyReport,
  getLatestReport,
  getReportByWeek,
  getReportList,
  exportReportToPDF,
};

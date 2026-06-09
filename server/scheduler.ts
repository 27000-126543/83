import cron from 'node-cron';
import { generateDailyQuestions, generateDailyVisitors, generateRareFragments } from './services/dailyEventService';
import { startWeeklyTournament } from './services/battleService';
import { generateWeeklyReport } from './services/reportService';
import { updateAllLeaderboards } from './services/leaderboardService';
import BorrowRecord from './models/BorrowRecord';
import User from './models/User';

export const scheduleDailyEvents = (): void => {
  cron.schedule('0 0 * * *', async () => {
    console.log('🌅 开始生成每日事件...');
    try {
      await Promise.all([
        generateDailyQuestions(),
        generateDailyVisitors(),
        generateRareFragments(),
        resetDailyProgress(),
      ]);
      console.log('✅ 每日事件生成完成');
    } catch (error) {
      console.error('❌ 每日事件生成失败:', error);
    }
  }, {
    timezone: 'Asia/Shanghai',
  });

  cron.schedule('*/5 * * * *', async () => {
    try {
      await checkOverdueBooks();
    } catch (error) {
      console.error('检查逾期图书失败:', error);
    }
  });

  cron.schedule('* * * * *', async () => {
    try {
      await updateUserActivity();
    } catch (error) {
      console.error('更新用户活跃状态失败:', error);
    }
  });
};

export const scheduleWeeklyCompetitions = (): void => {
  cron.schedule('0 20 * * 6', async () => {
    console.log('🏆 开始每周学术竞赛...');
    try {
      await startWeeklyTournament();
      console.log('✅ 每周学术竞赛已启动');
    } catch (error) {
      console.error('❌ 每周学术竞赛启动失败:', error);
    }
  }, {
    timezone: 'Asia/Shanghai',
  });
};

export const scheduleWeeklyReports = (): void => {
  cron.schedule('0 1 * * 1', async () => {
    console.log('📊 开始生成每周运营报告...');
    try {
      await generateWeeklyReport();
      console.log('✅ 每周运营报告生成完成');
    } catch (error) {
      console.error('❌ 每周运营报告生成失败:', error);
    }
  }, {
    timezone: 'Asia/Shanghai',
  });
};

export const scheduleLeaderboardUpdates = (): void => {
  cron.schedule('*/10 * * * *', async () => {
    try {
      await updateAllLeaderboards();
    } catch (error) {
      console.error('排行榜更新失败:', error);
    }
  });
};

const resetDailyProgress = async (): Promise<void> => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  await User.updateMany(
    { lastDailyReward: { $lt: today } },
    { $set: { lastDailyReward: null } }
  );
  
  console.log('✅ 每日进度已重置');
};

const checkOverdueBooks = async (): Promise<void> => {
  const now = new Date();
  
  const overdueRecords = await BorrowRecord.find({
    status: 'active',
    dueDate: { $lt: now },
  });

  for (const record of overdueRecords) {
    const daysOverdue = Math.floor((now.getTime() - record.dueDate.getTime()) / (1000 * 60 * 60 * 24));
    
    record.status = 'overdue';
    record.lateFee = daysOverdue * 10;
    
    await record.save();
    
    const user = await User.findById(record.borrowerId);
    if (user) {
      user.reputation = Math.max(0, user.reputation - 2);
      await user.save();
    }
  }

  if (overdueRecords.length > 0) {
    console.log(`⚠️  已处理 ${overdueRecords.length} 条逾期借阅记录`);
  }
};

const updateUserActivity = async (): Promise<void> => {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  
  const result = await User.updateMany(
    {
      isOnline: true,
      lastActive: { $lt: fiveMinutesAgo },
    },
    {
      $set: {
        isOnline: false,
        socketId: null,
      },
    }
  );

  if (result.modifiedCount > 0) {
    console.log(`💤 已将 ${result.modifiedCount} 名不活跃用户标记为离线`);
  }
};

export default {
  scheduleDailyEvents,
  scheduleWeeklyCompetitions,
  scheduleWeeklyReports,
  scheduleLeaderboardUpdates,
};

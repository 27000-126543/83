import { v4 as uuidv4 } from 'uuid';
import {
  DailyQuestion,
  DailyVisitor,
  RareFragment,
  UserDailyProgress,
  IDailyQuestion,
  IDailyVisitor,
  IRareFragment,
} from '../models/DailyEvent';
import QuestionBank from '../models/QuestionBank';
import MagicBook from '../models/MagicBook';
import User from '../models/User';
import { NotFoundError, BadRequestError } from '../middleware/errorHandler';
import { cacheSet, cacheGet, cacheDel, publish } from '../database';
import { calculateLevelFromExperience } from './knowledgeEngine';
import { ElementType, ELEMENT_TYPES } from '../config';

export const generateDailyQuestions = async (): Promise<IDailyQuestion[]> => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  await DailyQuestion.deleteMany({ createdAt: { $lt: today } });

  const questions: IDailyQuestion[] = [];

  for (const element of ELEMENT_TYPES) {
    const elementQuestions = await QuestionBank.aggregate([
      { $match: { element, isActive: true, difficulty: { $lte: 5 } } },
      { $sample: { size: 2 } },
    ]);

    for (const q of elementQuestions) {
      const question = new DailyQuestion({
        id: uuidv4(),
        element,
        difficulty: q.difficulty,
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        experienceReward: 10 + q.difficulty * 5,
        pointsReward: 5 + q.difficulty * 3,
      });
      await question.save();
      questions.push(question);
    }
  }

  await cacheSet('daily:questions', questions, 24 * 60 * 60);

  return questions;
};

export const generateDailyVisitors = async (): Promise<IDailyVisitor[]> => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  await DailyVisitor.deleteMany({ expiresAt: { $lt: today } });

  const visitorNames = [
    '流浪学者艾琳', '神秘旅人凯恩', '古老的图书管理员', 
    '火焰法师学徒', '冰霜女巫', '雷电术士',
    '大地贤者', '风语者', '光明牧师', '暗影刺客',
    '奥术大师', '炼金术士', '占星师', '召唤师'
  ];

  const visitorCount = 5 + Math.floor(Math.random() * 5);
  const visitors: IDailyVisitor[] = [];

  for (let i = 0; i < visitorCount; i++) {
    const element = ELEMENT_TYPES[Math.floor(Math.random() * ELEMENT_TYPES.length)];
    const question = await QuestionBank.findOne({ element, isActive: true });
    
    if (!question) continue;

    const visitor = new DailyVisitor({
      id: uuidv4(),
      name: visitorNames[Math.floor(Math.random() * visitorNames.length)],
      avatar: `visitor_${element}.png`,
      description: `一位寻求${getElementName(element)}知识的旅人`,
      element,
      question: question.question,
      options: question.options,
      correctAnswer: question.correctAnswer,
      reward: {
        experience: 20 + Math.floor(Math.random() * 30),
        points: 10 + Math.floor(Math.random() * 20),
        gold: 50 + Math.floor(Math.random() * 100),
        reputation: 3 + Math.floor(Math.random() * 5),
      },
      penalty: {
        reputation: -2 - Math.floor(Math.random() * 3),
      },
      expiresAt: tomorrow,
    });

    await visitor.save();
    visitors.push(visitor);
  }

  await cacheSet('daily:visitors', visitors, 24 * 60 * 60);

  return visitors;
};

export const generateRareFragments = async (): Promise<IRareFragment[]> => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  await RareFragment.deleteMany({ expiresAt: { $lt: today } });

  const rareBooks = await MagicBook.aggregate([
    { $match: { rarity: { $in: ['epic', 'legendary', 'mythic'] } } },
    { $sample: { size: 10 } },
  ]);

  const fragments: IRareFragment[] = [];

  for (const book of rareBooks) {
    const partCount = book.rarity === 'mythic' ? 5 : book.rarity === 'legendary' ? 4 : 3;
    
    for (let i = 1; i <= Math.min(2, partCount); i++) {
      const fragment = new RareFragment({
        id: uuidv4(),
        parentBookId: book._id,
        bookTitle: book.title,
        element: book.element,
        rarity: book.rarity,
        fragmentNumber: i,
        totalFragments: partCount,
        description: `${book.title} - 残页 ${i}/${partCount}`,
        synthesisReward: {
          experience: 50 + (partCount * 20),
          points: 25 + (partCount * 10),
        },
        expiresAt: tomorrow,
      });

      await fragment.save();
      fragments.push(fragment);
    }
  }

  await cacheSet('daily:fragments', fragments, 24 * 60 * 60);

  return fragments;
};

const getElementName = (element: string): string => {
  const names: Record<string, string> = {
    fire: '火焰',
    ice: '冰霜',
    lightning: '雷电',
    earth: '大地',
    wind: '风暴',
    light: '光明',
    dark: '暗影',
    arcane: '奥术',
  };
  return names[element] || element;
};

export const answerDailyQuestion = async (
  userId: string,
  questionId: string,
  answerIndex: number
): Promise<{
  isCorrect: boolean;
  experienceGained: number;
  pointsGained: number;
  reputationChange: number;
  explanation: string;
}> => {
  const cacheKey = `daily:questions`;
  let questions = await cacheGet<IDailyQuestion[]>(cacheKey);
  
  if (!questions) {
    questions = await DailyQuestion.find().exec();
    await cacheSet(cacheKey, questions, 24 * 60 * 60);
  }

  const question = questions.find(q => q.id === questionId);
  
  if (!question) {
    throw NotFoundError('问题不存在或已过期');
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let userProgress = await UserDailyProgress.findOne({
    userId,
    date: { $gte: today },
  });

  if (!userProgress) {
    userProgress = new UserDailyProgress({
      userId,
      date: today,
      questionsAnswered: [],
      visitorsHelped: [],
      fragmentsCollected: [],
      fragmentsSynthesized: [],
      dailyRewardClaimed: false,
      dailyStreak: 0,
    });
  }

  const alreadyAnswered = userProgress.questionsAnswered.find(
    q => q.questionId === questionId
  );

  if (alreadyAnswered) {
    throw BadRequestError('您已回答过这个问题');
  }

  const isCorrect = answerIndex === question.correctAnswer;
  
  userProgress.questionsAnswered.push({
    questionId,
    isCorrect,
    answeredAt: new Date(),
  });

  let experienceGained = 0;
  let pointsGained = 0;
  let reputationChange = 0;

  const user = await User.findById(userId);
  if (!user) {
    throw NotFoundError('用户不存在');
  }

  if (isCorrect) {
    experienceGained = question.experienceReward;
    pointsGained = question.pointsReward;
    
    const currentKnowledge = (user.knowledge as unknown as Record<string, number>)[question.element] || 0;
    user.knowledge.set(question.element, currentKnowledge + Math.floor(experienceGained / 10));
    
    user.experience += experienceGained;
    user.points += pointsGained;

    const levelData = calculateLevelFromExperience(user.experience);
    if (levelData.level > user.level) {
      user.level = levelData.level;
      user.gold += user.level * 100;
      user.points += user.level * 50;
    }
  } else {
    reputationChange = -2;
    user.reputation = Math.max(0, user.reputation + reputationChange);
  }

  await Promise.all([
    user.save(),
    userProgress.save(),
    cacheDel(`user:${userId}:profile`),
  ]);

  return {
    isCorrect,
    experienceGained,
    pointsGained,
    reputationChange,
    explanation: question.explanation || '',
  };
};

export const helpVisitor = async (
  userId: string,
  visitorId: string,
  answerIndex: number
): Promise<{
  isCorrect: boolean;
  rewards: { experience: number; points: number; gold: number; reputation: number };
  penalty: { reputation: number };
}> => {
  const cacheKey = `daily:visitors`;
  let visitors = await cacheGet<IDailyVisitor[]>(cacheKey);
  
  if (!visitors) {
    visitors = await DailyVisitor.find({ expiresAt: { $gt: new Date() } }).exec();
    await cacheSet(cacheKey, visitors, 24 * 60 * 60);
  }

  const visitor = visitors.find(v => v.id === visitorId);
  
  if (!visitor) {
    throw NotFoundError('访客不存在或已离开');
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let userProgress = await UserDailyProgress.findOne({
    userId,
    date: { $gte: today },
  });

  if (!userProgress) {
    userProgress = new UserDailyProgress({
      userId,
      date: today,
      questionsAnswered: [],
      visitorsHelped: [],
      fragmentsCollected: [],
      fragmentsSynthesized: [],
      dailyRewardClaimed: false,
      dailyStreak: 0,
    });
  }

  const alreadyHelped = userProgress.visitorsHelped.find(
    v => v.visitorId === visitorId
  );

  if (alreadyHelped) {
    throw BadRequestError('您已帮助过这位访客');
  }

  const isCorrect = answerIndex === visitor.correctAnswer;
  
  userProgress.visitorsHelped.push({
    visitorId,
    isCorrect,
    answeredAt: new Date(),
  });

  const user = await User.findById(userId);
  if (!user) {
    throw NotFoundError('用户不存在');
  }

  let rewards = { experience: 0, points: 0, gold: 0, reputation: 0 };
  const penalty = { reputation: 0 };

  if (isCorrect) {
    rewards = { ...visitor.reward };
    user.experience += rewards.experience;
    user.points += rewards.points;
    user.gold += rewards.gold;
    user.reputation = Math.min(1000, user.reputation + rewards.reputation);
    
    const currentKnowledge = (user.knowledge as unknown as Record<string, number>)[visitor.element] || 0;
    user.knowledge.set(visitor.element, currentKnowledge + Math.floor(rewards.experience / 5));

    await publish('global:visitor_helped', {
      type: 'visitor_helped',
      username: user.username,
      visitorName: visitor.name,
      element: visitor.element,
    });
  } else {
    penalty.reputation = visitor.penalty.reputation;
    user.reputation = Math.max(0, user.reputation + penalty.reputation);
  }

  await Promise.all([
    user.save(),
    userProgress.save(),
    cacheDel(`user:${userId}:profile`),
  ]);

  return {
    isCorrect,
    rewards: isCorrect ? rewards : { experience: 0, points: 0, gold: 0, reputation: 0 },
    penalty: isCorrect ? { reputation: 0 } : penalty,
  };
};

export const collectFragment = async (
  userId: string,
  fragmentId: string
): Promise<{
  success: boolean;
  message: string;
  fragment?: IRareFragment;
  book?: unknown;
}> => {
  const cacheKey = `daily:fragments`;
  let fragments = await cacheGet<IRareFragment[]>(cacheKey);
  
  if (!fragments) {
    fragments = await RareFragment.find({ expiresAt: { $gt: new Date() } }).exec();
    await cacheSet(cacheKey, fragments, 24 * 60 * 60);
  }

  const fragment = fragments.find(f => f.id === fragmentId);
  
  if (!fragment) {
    throw NotFoundError('残页不存在或已过期');
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let userProgress = await UserDailyProgress.findOne({
    userId,
    date: { $gte: today },
  });

  if (!userProgress) {
    userProgress = new UserDailyProgress({
      userId,
      date: today,
      questionsAnswered: [],
      visitorsHelped: [],
      fragmentsCollected: [],
      fragmentsSynthesized: [],
      dailyRewardClaimed: false,
      dailyStreak: 0,
    });
  }

  const alreadyCollected = userProgress.fragmentsCollected.find(
    f => f.fragmentId === fragmentId
  );

  if (alreadyCollected) {
    throw BadRequestError('您已收集过这张残页');
  }

  userProgress.fragmentsCollected.push({
    fragmentId,
    collectedAt: new Date(),
  });

  const user = await User.findById(userId);
  if (!user) {
    throw NotFoundError('用户不存在');
  }

  const existingFragments = await MagicBook.find({
    ownerId: userId,
    parentBookId: fragment.parentBookId,
    isFragment: true,
  });

  const allFragments = [...existingFragments];

  const newFragment = new MagicBook({
    title: `${fragment.bookTitle} - 残页 ${fragment.fragmentNumber}`,
    author: '残页收集',
    description: fragment.description,
    element: fragment.element,
    rarity: fragment.rarity,
    knowledgeValue: Math.floor(50 * (fragment.fragmentNumber / fragment.totalFragments)),
    readingTime: 10,
    pages: 20,
    isFragment: true,
    fragmentParts: fragment.totalFragments,
    fragmentsCollected: fragment.fragmentNumber,
    parentBookId: fragment.parentBookId,
    ownerId: userId,
  });

  await newFragment.save();
  allFragments.push(newFragment);

  userProgress.fragmentsCollected.push({
    fragmentId,
    collectedAt: new Date(),
  });

  await userProgress.save();

  const collectedParts = new Set(allFragments.map(f => f.fragmentsCollected));
  let synthesizedBook = null;

  if (collectedParts.size >= fragment.totalFragments) {
    const parentBook = await MagicBook.findById(fragment.parentBookId);
    if (parentBook) {
      synthesizedBook = await synthesizeFragments(userId, fragment.parentBookId.toString(), allFragments, fragment);
      
      await MagicBook.deleteMany({
        ownerId: userId,
        parentBookId: fragment.parentBookId,
        isFragment: true,
      });

      userProgress.fragmentsSynthesized.push({
        fragmentId,
        synthesizedAt: new Date(),
        resultingBookId: synthesizedBook._id,
      });

      await userProgress.save();

      const user = await User.findById(userId);
      if (user) {
        user.experience += fragment.synthesisReward.experience;
        user.points += fragment.synthesisReward.points;
        await user.save();
        await cacheDel(`user:${userId}:profile`);
      }

      await publish('global:book_synthesized', {
        type: 'book_synthesized',
        username: user?.username || '未知玩家',
        bookTitle: fragment.bookTitle,
        element: fragment.element,
        rarity: fragment.rarity,
      });
    }
  }

  return {
    success: true,
    message: synthesizedBook 
      ? `恭喜！您已收集齐所有残页，成功合成《${fragment.bookTitle}》！` 
      : `成功收集残页 ${fragment.fragmentNumber}/${fragment.totalFragments}`,
    fragment,
    book: synthesizedBook,
  };
};

const synthesizeFragments = async (
  userId: string,
  parentBookId: string,
  fragments: unknown[],
  fragmentData: IRareFragment
) => {
  const parentBook = await MagicBook.findById(parentBookId);
  
  if (!parentBook) {
    throw NotFoundError('母书不存在');
  }

  const synthesizedBook = new MagicBook({
    title: parentBook.title,
    author: parentBook.author,
    description: parentBook.description,
    element: parentBook.element,
    rarity: parentBook.rarity,
    knowledgeValue: parentBook.knowledgeValue,
    readingTime: parentBook.readingTime,
    pages: parentBook.pages,
    coverImage: parentBook.coverImage,
    isFragment: false,
    ownerId: userId,
    acquiredAt: new Date(),
    isLimitedEdition: fragmentData.rarity === 'mythic' || fragmentData.rarity === 'legendary',
    limitedEditionSeason: new Date().getFullYear().toString(),
    tags: ['synthesized', ...(parentBook.tags || [])],
  });

  await synthesizedBook.save();
  return synthesizedBook;
};

export const claimDailyReward = async (
  userId: string
): Promise<{
  success: boolean;
  streak: number;
  rewards: { gold: number; points: number; experience: number };
}> => {
  const user = await User.findById(userId);
  if (!user) {
    throw NotFoundError('用户不存在');
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const lastProgress = await UserDailyProgress.findOne({
    userId,
    date: { $gte: yesterday, $lt: today },
  }).sort({ date: -1 });

  const currentProgress = await UserDailyProgress.findOne({
    userId,
    date: { $gte: today },
  });

  if (currentProgress?.dailyRewardClaimed) {
    throw BadRequestError('您已领取今日奖励');
  }

  let streak = 1;
  if (lastProgress?.dailyRewardClaimed) {
    streak = lastProgress.dailyStreak + 1;
  }

  const rewards = {
    gold: 100 + streak * 20,
    points: 50 + streak * 10,
    experience: 20 + streak * 5,
  };

  user.gold += rewards.gold;
  user.points += rewards.points;
  user.experience += rewards.experience;

  const levelData = calculateLevelFromExperience(user.experience);
  if (levelData.level > user.level) {
    user.level = levelData.level;
    user.gold += user.level * 100;
    user.points += user.level * 50;
  }

  if (!currentProgress) {
    const newProgress = new UserDailyProgress({
      userId,
      date: today,
      questionsAnswered: [],
      visitorsHelped: [],
      fragmentsCollected: [],
      fragmentsSynthesized: [],
      dailyRewardClaimed: true,
      dailyStreak: streak,
    });
    await newProgress.save();
  } else {
    currentProgress.dailyRewardClaimed = true;
    currentProgress.dailyStreak = streak;
    await currentProgress.save();
  }

  await user.save();
  await cacheDel(`user:${userId}:profile`);

  return {
    success: true,
    streak,
    rewards,
  };
};

export const getTodaysEvents = async (): Promise<{
  questions: IDailyQuestion[];
  visitors: IDailyVisitor[];
  fragments: IRareFragment[];
}> => {
  const [questions, visitors, fragments] = await Promise.all([
    cacheGet<IDailyQuestion[]>('daily:questions').then(cached => 
      cached || DailyQuestion.find().exec()
    ),
    cacheGet<IDailyVisitor[]>('daily:visitors').then(cached =>
      cached || DailyVisitor.find({ expiresAt: { $gt: new Date() } }).exec()
    ),
    cacheGet<IRareFragment[]>('daily:fragments').then(cached =>
      cached || RareFragment.find({ expiresAt: { $gt: new Date() } }).exec()
    ),
  ]);

  return { questions, visitors, fragments };
};

export default {
  generateDailyQuestions,
  generateDailyVisitors,
  generateRareFragments,
  answerDailyQuestion,
  helpVisitor,
  collectFragment,
  claimDailyReward,
  getTodaysEvents,
};

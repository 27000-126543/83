import mongoose from 'mongoose';
import dotenv from 'dotenv';
import QuestionBank from '../models/QuestionBank';
import { questionSeeds } from '../data/questionBank';
import { connectDB } from '../database';

dotenv.config();

const initQuestions = async () => {
  try {
    console.log('📚 开始初始化题库...');
    
    const existingCount = await QuestionBank.countDocuments();
    console.log(`现有题库数量: ${existingCount}`);
    
    if (existingCount > 0) {
      console.log('⚠️  题库已存在数据，是否覆盖？(y/n)');
      const overwrite = process.argv.includes('--overwrite');
      if (!overwrite) {
        console.log('✅ 跳过题库初始化');
        return;
      }
      await QuestionBank.deleteMany({});
      console.log('🗑️  已清空现有题库');
    }
    
    const questions = questionSeeds.map(q => ({
      ...q,
      isActive: true,
      usageCount: 0,
      correctRate: 0.5,
      createdBy: null,
    }));
    
    const result = await QuestionBank.insertMany(questions);
    console.log(`✅ 成功插入 ${result.length} 道题目`);
    
    const elementStats: Record<string, number> = {};
    result.forEach(q => {
      elementStats[q.element] = (elementStats[q.element] || 0) + 1;
    });
    
    console.log('\n📊 各元素题目分布:');
    Object.entries(elementStats).forEach(([element, count]) => {
      console.log(`  ${element}: ${count} 道`);
    });
    
    const difficultyStats: Record<string, number> = {};
    result.forEach(q => {
      const range = Math.floor(q.difficulty / 3);
      const key = `${range * 3 + 1}-${(range + 1) * 3}`;
      difficultyStats[key] = (difficultyStats[key] || 0) + 1;
    });
    
    console.log('\n📊 难度分布:');
    Object.entries(difficultyStats).forEach(([range, count]) => {
      console.log(`  难度 ${range}: ${count} 道`);
    });
    
  } catch (error) {
    console.error('❌ 题库初始化失败:', error);
    process.exit(1);
  }
};

const initMagicBooks = async () => {
  try {
    console.log('\n📚 开始初始化魔法书籍...');
    const MagicBook = mongoose.model('MagicBook');
    
    const existingCount = await MagicBook.countDocuments();
    if (existingCount > 0) {
      console.log(`⚠️  已有 ${existingCount} 本书籍，跳过初始化`);
      return;
    }
    
    const books = [
      {
        title: '火焰入门基础',
        author: '炎龙大师',
        element: 'fire',
        rarity: 'common',
        knowledgeValue: 50,
        pages: 200,
        readingTime: 30,
        description: '适合初学者的火焰魔法基础教程',
        isFragment: false,
      },
      {
        title: '冰霜魔法进阶',
        author: '冰雪女王',
        element: 'ice',
        rarity: 'uncommon',
        knowledgeValue: 120,
        pages: 350,
        readingTime: 60,
        description: '深入学习冰霜魔法的进阶技巧',
        isFragment: false,
      },
      {
        title: '雷电奥义',
        author: '雷神托尔',
        element: 'lightning',
        rarity: 'rare',
        knowledgeValue: 250,
        pages: 500,
        readingTime: 120,
        description: '掌握雷电魔法的终极奥义',
        isFragment: false,
      },
      {
        title: '大地守护诀',
        author: '山岳巨人',
        element: 'earth',
        rarity: 'rare',
        knowledgeValue: 280,
        pages: 480,
        readingTime: 100,
        description: '坚不可摧的大地防御魔法',
        isFragment: false,
      },
      {
        title: '风之舞',
        author: '天空行者',
        element: 'wind',
        rarity: 'uncommon',
        knowledgeValue: 150,
        pages: 280,
        readingTime: 45,
        description: '优雅而致命的风系魔法',
        isFragment: false,
      },
      {
        title: '圣光救赎',
        author: '光明教皇',
        element: 'light',
        rarity: 'epic',
        knowledgeValue: 500,
        pages: 600,
        readingTime: 180,
        description: '神圣的光明治愈与净化魔法',
        isFragment: false,
      },
      {
        title: '暗影潜行',
        author: '暗夜使者',
        element: 'dark',
        rarity: 'epic',
        knowledgeValue: 480,
        pages: 550,
        readingTime: 150,
        description: '来无影去无踪的暗影秘术',
        isFragment: false,
      },
      {
        title: '奥术本源',
        author: '魔法开创者',
        element: 'arcane',
        rarity: 'legendary',
        knowledgeValue: 1000,
        pages: 800,
        readingTime: 300,
        description: '探索魔法本质的至高典籍',
        isFragment: false,
      },
    ];
    
    const result = await MagicBook.insertMany(books.map(b => ({ ...b, ownerId: 'system', isBorrowed: false })));
    console.log(`✅ 成功初始化 ${result.length} 本魔法书籍`);
    
  } catch (error) {
    console.error('❌ 魔法书籍初始化失败:', error);
  }
};

const initDatabase = async () => {
  try {
    await connectDB();
    console.log('🔗 数据库连接成功');
    
    await initQuestions();
    await initMagicBooks();
    
    console.log('\n🎉 数据库初始化完成！');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ 数据库初始化失败:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  initDatabase();
}

export default initDatabase;

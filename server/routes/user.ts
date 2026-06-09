import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import userService from '../services/userService';
import bookService from '../services/bookService';

const router = Router();

router.get('/profile/:userId', async (req, res, next) => {
  try {
    const user = await userService.getUserById(req.params.userId);
    if (!user) {
      res.status(404).json({ message: '用户不存在' });
      return;
    }
    const userObj = user.toObject();
    delete (userObj as { password?: string }).password;
    res.json({
      success: true,
      data: userObj,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/progress', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const progress = await userService.getUserProgress(req.user._id.toString());
    res.json({
      success: true,
      data: progress,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/book-stats', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const stats = await bookService.getBookStats(req.user._id.toString());
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/online', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const result = await userService.getOnlineUsers(page, limit);
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/search', async (req, res, next) => {
  try {
    const query = req.query.q as string;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    if (!query) {
      res.status(400).json({ message: '请提供搜索关键词' });
      return;
    }
    const result = await userService.searchUsers(query, page, limit);
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.put('/skills/:skillName/upgrade', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const skillName = req.params.skillName as 'speedBoost' | 'interference' | 'criticalHit';
    if (!['speedBoost', 'interference', 'criticalHit'].includes(skillName)) {
      res.status(400).json({ message: '无效的技能名称' });
      return;
    }
    const result = await userService.upgradeSkill(req.user._id.toString(), skillName);
    res.json({
      success: true,
      data: result,
      message: '技能升级成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/knowledge/:element/add', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const element = req.params.element;
    const amount = parseInt(req.body.amount) || 0;
    const user = await userService.addKnowledge(req.user._id.toString(), element as any, amount);
    res.json({
      success: true,
      data: user,
      message: '知识添加成功',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:userId/knowledge', async (req, res, next) => {
  try {
    const totalKnowledge = await userService.getTotalKnowledge(req.params.userId);
    res.json({
      success: true,
      data: { totalKnowledge },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

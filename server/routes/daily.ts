import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import dailyEventService from '../services/dailyEventService';

const router = Router();

router.get('/today', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const events = await dailyEventService.getTodayEvents(req.user._id.toString());
    res.json({
      success: true,
      data: events,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:eventId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const event = await dailyEventService.getEventById(
      req.params.eventId,
      req.user._id.toString()
    );
    if (!event) {
      res.status(404).json({ message: '事件不存在' });
      return;
    }
    res.json({
      success: true,
      data: event,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:eventId/question/answer', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { answer } = req.body;
    const result = await dailyEventService.answerDailyQuestion(
      req.params.eventId,
      req.user._id.toString(),
      answer
    );
    res.json({
      success: true,
      data: result,
      message: result.isCorrect ? '回答正确！' : '回答错误',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:eventId/visitor/help', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { action } = req.body;
    const result = await dailyEventService.helpVisitor(
      req.params.eventId,
      req.user._id.toString(),
      action
    );
    res.json({
      success: true,
      data: result,
      message: '已帮助访客',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/fragments/collect', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await dailyEventService.collectFragment(req.user._id.toString());
    res.json({
      success: true,
      data: result,
      message: '已收集残页',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/fragments/synthesize', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { parentBookId } = req.body;
    const result = await dailyEventService.synthesizeFragments(
      req.user._id.toString(),
      parentBookId
    );
    if (!result) {
      res.status(400).json({ message: '残页不足' });
      return;
    }
    res.json({
      success: true,
      data: result,
      message: '合成成功！',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/fragments/available', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const fragments = await dailyEventService.getAvailableFragments();
    res.json({
      success: true,
      data: fragments,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/fragments/user/:userId', async (req, res, next) => {
  try {
    const fragments = await dailyEventService.getUserFragments(req.params.userId);
    res.json({
      success: true,
      data: fragments,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/history/user/:userId', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await dailyEventService.getUserEventHistory(
      req.params.userId,
      page,
      limit
    );
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/stats/user/:userId', async (req, res, next) => {
  try {
    const stats = await dailyEventService.getUserEventStats(req.params.userId);
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/events/refresh', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const events = await dailyEventService.refreshDailyEvents(req.user._id.toString());
    res.json({
      success: true,
      data: events,
      message: '事件已刷新',
    });
  } catch (error) {
    next(error);
  }
});

export default router;

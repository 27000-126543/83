import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import battleService from '../services/battleService';
import { battleLimiter } from '../middleware/rateLimiter';

const router = Router();

router.post('/match', authMiddleware, battleLimiter, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await battleService.findMatch(req.user._id.toString());
    res.json({
      success: true,
      data: result,
      message: '已加入匹配队列',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/match/cancel', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await battleService.cancelMatch(req.user._id.toString());
    res.json({
      success: true,
      data: result,
      message: '已取消匹配',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/active', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const battle = await battleService.getActiveBattle(req.user._id.toString());
    res.json({
      success: true,
      data: battle,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:battleId', async (req, res, next) => {
  try {
    const battle = await battleService.getBattleById(req.params.battleId);
    if (!battle) {
      res.status(404).json({ message: '对战不存在' });
      return;
    }
    res.json({
      success: true,
      data: battle,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:battleId/answer', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { questionId, answer, timeTaken } = req.body;
    const result = await battleService.submitAnswer(
      req.params.battleId,
      req.user._id.toString(),
      questionId,
      answer,
      timeTaken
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

router.post('/:battleId/skill', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { skillType } = req.body;
    if (!['speedBoost', 'interference', 'criticalHit'].includes(skillType)) {
      res.status(400).json({ message: '无效的技能类型' });
      return;
    }
    const result = await battleService.useSkill(
      req.params.battleId,
      req.user._id.toString(),
      skillType
    );
    res.json({
      success: true,
      data: result,
      message: '技能已使用',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:battleId/forfeit', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await battleService.forfeitBattle(
      req.params.battleId,
      req.user._id.toString()
    );
    res.json({
      success: true,
      data: result,
      message: '已投降',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/history/user/:userId', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await battleService.getUserBattleHistory(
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

router.get('/status/competition', async (req, res, next) => {
  try {
    const status = await battleService.getCompetitionStatus();
    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/queue/status', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const status = await battleService.getMatchmakingStatus(req.user._id.toString());
    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    next(error);
  }
});

export default router;

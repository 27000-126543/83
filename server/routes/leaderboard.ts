import { Router } from 'express';
import leaderboardService from '../services/leaderboardService';

const router = Router();

router.get('/players', async (req, res, next) => {
  try {
    const type = (req.query.type as string) || 'overall';
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    if (!['overall', 'knowledge', 'competition'].includes(type)) {
      res.status(400).json({ message: '无效的排行榜类型' });
      return;
    }

    const result = await leaderboardService.getPlayerLeaderboard(
      type as any,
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

router.get('/guilds', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const result = await leaderboardService.getGuildLeaderboard(page, limit);
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/libraries', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const result = await leaderboardService.getLibraryLeaderboard(page, limit);
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/user/:userId/rank', async (req, res, next) => {
  try {
    const rank = await leaderboardService.getUserRank(req.params.userId);
    if (!rank) {
      res.status(404).json({ message: '用户未上榜' });
      return;
    }
    res.json({
      success: true,
      data: rank,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/guild/:guildId/rank', async (req, res, next) => {
  try {
    const rank = await leaderboardService.getGuildRank(req.params.guildId);
    if (!rank) {
      res.status(404).json({ message: '公会未上榜' });
      return;
    }
    res.json({
      success: true,
      data: rank,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/library/:libraryId/rank', async (req, res, next) => {
  try {
    const rank = await leaderboardService.getLibraryRank(req.params.libraryId);
    if (!rank) {
      res.status(404).json({ message: '图书馆未上榜' });
      return;
    }
    res.json({
      success: true,
      data: rank,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/top/players', async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const type = (req.query.type as string) || 'overall';
    const players = await leaderboardService.getTopPlayers(limit, type as any);
    res.json({
      success: true,
      data: players,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/update', async (req, res, next) => {
  try {
    const secret = req.headers['x-admin-secret'];
    if (secret !== process.env.ADMIN_SECRET) {
      res.status(403).json({ message: '权限不足' });
      return;
    }
    await leaderboardService.updateAllLeaderboards();
    res.json({
      success: true,
      message: '排行榜已更新',
    });
  } catch (error) {
    next(error);
  }
});

export default router;

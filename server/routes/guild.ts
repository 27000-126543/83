import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import guildService from '../services/guildService';

const router = Router();

router.post('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { name, tag, description, avatar } = req.body;
    const guild = await guildService.createGuild(
      req.user._id.toString(),
      name,
      tag,
      description,
      avatar
    );
    res.status(201).json({
      success: true,
      data: guild,
      message: '公会创建成功',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:guildId', async (req, res, next) => {
  try {
    const guild = await guildService.getGuildById(req.params.guildId);
    if (!guild) {
      res.status(404).json({ message: '公会不存在' });
      return;
    }
    res.json({
      success: true,
      data: guild,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await guildService.listGuilds(page, limit);
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/user/:userId', async (req, res, next) => {
  try {
    const guild = await guildService.getUserGuild(req.params.userId);
    res.json({
      success: true,
      data: guild,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:guildId/join', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await guildService.joinGuild(
      req.params.guildId,
      req.user._id.toString()
    );
    res.json({
      success: true,
      data: result,
      message: '已加入公会',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:guildId/leave', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await guildService.leaveGuild(
      req.params.guildId,
      req.user._id.toString()
    );
    res.json({
      success: true,
      data: result,
      message: '已离开公会',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:guildId/members', async (req, res, next) => {
  try {
    const members = await guildService.getGuildMembers(req.params.guildId);
    res.json({
      success: true,
      data: members,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:guildId/contribute/gold', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { amount } = req.body;
    const result = await guildService.contributeGold(
      req.params.guildId,
      req.user._id.toString(),
      amount
    );
    res.json({
      success: true,
      data: result,
      message: '金币贡献成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:guildId/contribute/book', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { bookId } = req.body;
    const result = await guildService.contributeBook(
      req.params.guildId,
      req.user._id.toString(),
      bookId
    );
    res.json({
      success: true,
      data: result,
      message: '书籍贡献成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:guildId/upgrade', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await guildService.upgradeGuild(
      req.params.guildId,
      req.user._id.toString()
    );
    res.json({
      success: true,
      data: result,
      message: '公会升级成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:guildId/discussion-room', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { name, description } = req.body;
    const result = await guildService.createDiscussionRoom(
      req.params.guildId,
      req.user._id.toString(),
      name,
      description
    );
    res.status(201).json({
      success: true,
      data: result,
      message: '研讨厅创建成功',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:guildId/library', async (req, res, next) => {
  try {
    const library = await guildService.getGuildLibrary(req.params.guildId);
    res.json({
      success: true,
      data: library,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:guildId/discussion-rooms', async (req, res, next) => {
  try {
    const rooms = await guildService.getDiscussionRooms(req.params.guildId);
    res.json({
      success: true,
      data: rooms,
    });
  } catch (error) {
    next(error);
  }
});

router.put('/:guildId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const guild = await guildService.updateGuild(
      req.params.guildId,
      req.user._id.toString(),
      req.body
    );
    res.json({
      success: true,
      data: guild,
      message: '公会信息更新成功',
    });
  } catch (error) {
    next(error);
  }
});

export default router;

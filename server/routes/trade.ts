import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import tradeService from '../services/tradeService';

const router = Router();

router.get('/price-suggestion', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const element = req.query.element as string;
    const rarity = req.query.rarity as string;
    if (!element || !rarity) {
      res.status(400).json({ message: '请提供元素和稀有度' });
      return;
    }
    const suggestion = await tradeService.getPriceSuggestion(element, rarity);
    res.json({
      success: true,
      data: suggestion,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { itemId, itemType, price } = req.body;
    if (!['book', 'fragment'].includes(itemType)) {
      res.status(400).json({ message: '物品类型只能是 book 或 fragment' });
      return;
    }
    const listing = await tradeService.createTradeListing(
      req.user._id.toString(),
      itemId,
      itemType as 'book' | 'fragment',
      price
    );
    res.status(201).json({
      success: true,
      data: listing,
      message: '已上架交易',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const element = req.query.element as string | undefined;
    const rarity = req.query.rarity as string | undefined;
    const itemType = req.query.itemType as string | undefined;
    const minPrice = req.query.minPrice ? parseInt(req.query.minPrice as string) : undefined;
    const maxPrice = req.query.maxPrice ? parseInt(req.query.maxPrice as string) : undefined;
    const sortBy = req.query.sortBy as string || 'createdAt';
    const sortOrder = req.query.sortOrder as string || 'desc';

    const result = await tradeService.listTrades(
      page,
      limit,
      { element, rarity, itemType, minPrice, maxPrice },
      sortBy,
      sortOrder
    );
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:tradeId', async (req, res, next) => {
  try {
    const trade = await tradeService.getTradeById(req.params.tradeId);
    if (!trade) {
      res.status(404).json({ message: '交易不存在' });
      return;
    }
    res.json({
      success: true,
      data: trade,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:tradeId/buy', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await tradeService.buyItem(
      req.params.tradeId,
      req.user._id.toString()
    );
    res.json({
      success: true,
      data: result,
      message: '购买成功！',
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:tradeId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await tradeService.cancelTrade(
      req.params.tradeId,
      req.user._id.toString()
    );
    res.json({
      success: true,
      data: result,
      message: '已取消上架',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/user/:userId/listings', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const status = req.query.status as string | undefined;
    const result = await tradeService.getUserListings(
      req.params.userId,
      page,
      limit,
      status
    );
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/user/:userId/purchases', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await tradeService.getUserPurchases(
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

router.get('/user/:userId/sales', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await tradeService.getUserSales(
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

router.get('/history/prices', async (req, res, next) => {
  try {
    const element = req.query.element as string;
    const rarity = req.query.rarity as string;
    const days = parseInt(req.query.days as string) || 7;
    if (!element || !rarity) {
      res.status(400).json({ message: '请提供元素和稀有度' });
      return;
    }
    const history = await tradeService.getPriceHistory(element, rarity, days);
    res.json({
      success: true,
      data: history,
    });
  } catch (error) {
    next(error);
  }
});

export default router;

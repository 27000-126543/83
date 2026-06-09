import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import authService from '../services/authService';
import { authLimiter } from '../middleware/rateLimiter';

const router = Router();

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const result = await authService.register(req.body);
    res.status(201).json({
      success: true,
      data: result,
      message: '注册成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    res.json({
      success: true,
      data: result,
      message: '登录成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    await authService.logout(req.user._id.toString());
    res.json({
      success: true,
      message: '登出成功',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/me', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const user = await authService.getCurrentUser(req.user._id.toString());
    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
});

router.put('/profile', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const user = await authService.updateUserProfile(req.user._id.toString(), req.body);
    res.json({
      success: true,
      data: user,
      message: '个人信息更新成功',
    });
  } catch (error) {
    next(error);
  }
});

router.put('/password', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { oldPassword, newPassword } = req.body;
    await authService.changePassword(req.user._id.toString(), oldPassword, newPassword);
    res.json({
      success: true,
      message: '密码修改成功',
    });
  } catch (error) {
    next(error);
  }
});

export default router;

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import User, { IUser } from '../models/User';

export interface AuthRequest extends Request {
  user?: IUser;
}

export interface TokenPayload {
  userId: string;
  username: string;
  iat: number;
  exp: number;
}

export const generateToken = (userId: string, username: string): string => {
  return jwt.sign(
    { userId, username },
    config.jwtSecret,
    { expiresIn: config.jwtExpire }
  );
};

export const verifyToken = (token: string): TokenPayload | null => {
  try {
    return jwt.verify(token, config.jwtSecret) as TokenPayload;
  } catch {
    return null;
  }
};

export const authMiddleware = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ message: '未提供认证令牌' });
      return;
    }

    const token = authHeader.split(' ')[1];
    const payload = verifyToken(token);

    if (!payload) {
      res.status(401).json({ message: '认证令牌无效或已过期' });
      return;
    }

    const user = await User.findById(payload.userId).select('-password');
    
    if (!user) {
      res.status(401).json({ message: '用户不存在' });
      return;
    }

    if (!user.isOnline) {
      user.isOnline = true;
      user.lastActive = new Date();
      await user.save();
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ message: '认证过程中发生错误' });
  }
};

export const socketAuthMiddleware = async (
  socket: {
    handshake: { auth: { token?: string }; address: string };
    request: { headers: { authorization?: string } };
    data: { user?: IUser };
    disconnect: (close?: boolean) => void;
  },
  next: (err?: Error) => void
): Promise<void> => {
  try {
    const token = socket.handshake.auth?.token || 
                  socket.request.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      next(new Error('未提供认证令牌'));
      return;
    }

    const payload = verifyToken(token);
    if (!payload) {
      next(new Error('认证令牌无效或已过期'));
      return;
    }

    const user = await User.findById(payload.userId).select('-password');
    if (!user) {
      next(new Error('用户不存在'));
      return;
    }

    user.isOnline = true;
    user.socketId = (socket as unknown as { id: string }).id;
    user.lastActive = new Date();
    await user.save();

    socket.data.user = user;
    next();
  } catch (error) {
    console.error('Socket auth middleware error:', error);
    next(new Error('认证过程中发生错误'));
  }
};

export const requirePermission = (
  permissionCheck: (user: IUser) => boolean
) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }

    if (!permissionCheck(req.user)) {
      res.status(403).json({ message: '权限不足' });
      return;
    }

    next();
  };
};

export default {
  generateToken,
  verifyToken,
  authMiddleware,
  socketAuthMiddleware,
  requirePermission,
};

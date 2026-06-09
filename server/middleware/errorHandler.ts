import { Request, Response, NextFunction } from 'express';
import { config } from '../config';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const NotFoundError = (message: string = '资源未找到'): AppError => 
  new AppError(message, 404);

export const BadRequestError = (message: string = '请求参数错误'): AppError => 
  new AppError(message, 400);

export const UnauthorizedError = (message: string = '未授权'): AppError => 
  new AppError(message, 401);

export const ForbiddenError = (message: string = '禁止访问'): AppError => 
  new AppError(message, 403);

export const ConflictError = (message: string = '资源冲突'): AppError => 
  new AppError(message, 409);

export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.path} - Error:`, err);

  let statusCode = 500;
  let message = '服务器内部错误';

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = err.message;
  } else if (err.name === 'MongoError' && (err as { code: number }).code === 11000) {
    statusCode = 409;
    message = '数据已存在';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = '认证令牌无效';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = '认证令牌已过期';
  }

  const response: {
    message: string;
    status: number;
    stack?: string;
    timestamp: string;
    path: string;
  } = {
    message,
    status: statusCode,
    timestamp: new Date().toISOString(),
    path: req.path,
  };

  if (config.nodeEnv === 'development') {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

export const notFoundHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  next(NotFoundError(`路径 ${req.method} ${req.path} 不存在`));
};

export default {
  AppError,
  NotFoundError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError,
  errorHandler,
  notFoundHandler,
};

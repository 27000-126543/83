import bcrypt from 'bcryptjs';
import User, { IUser } from '../models/User';
import { generateToken } from '../middleware/auth';
import { BadRequestError, NotFoundError, UnauthorizedError, ConflictError } from '../middleware/errorHandler';
import { cacheSet, cacheGet, cacheDel } from '../database';

export interface RegisterData {
  username: string;
  email: string;
  password: string;
  avatar?: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: IUser;
  token: string;
  expiresIn: number;
}

export const register = async (data: RegisterData): Promise<AuthResponse> => {
  const existingUser = await User.findOne({
    $or: [{ email: data.email.toLowerCase() }, { username: data.username }],
  });

  if (existingUser) {
    if (existingUser.email === data.email.toLowerCase()) {
      throw ConflictError('该邮箱已被注册');
    }
    throw ConflictError('该用户名已被使用');
  }

  const hashedPassword = await bcrypt.hash(data.password, 12);

  const user = new User({
    username: data.username,
    email: data.email.toLowerCase(),
    password: hashedPassword,
    avatar: data.avatar || 'default_avatar.png',
  });

  await user.save();

  const token = generateToken(user._id.toString(), user.username);

  const userObj = user.toObject();
  delete (userObj as { password?: string }).password;

  return {
    user: userObj as IUser,
    token,
    expiresIn: 7 * 24 * 60 * 60,
  };
};

export const login = async (data: LoginData): Promise<AuthResponse> => {
  const user = await User.findOne({ email: data.email.toLowerCase() });

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  const isPasswordValid = await bcrypt.compare(data.password, user.password);

  if (!isPasswordValid) {
    throw UnauthorizedError('密码错误');
  }

  user.lastActive = new Date();
  user.isOnline = true;
  await user.save();

  const token = generateToken(user._id.toString(), user.username);

  await cacheSet(`user:${user._id}:session`, {
    token,
    loginAt: new Date().toISOString(),
  }, 7 * 24 * 60 * 60);

  const userObj = user.toObject();
  delete (userObj as { password?: string }).password;

  return {
    user: userObj as IUser,
    token,
    expiresIn: 7 * 24 * 60 * 60,
  };
};

export const logout = async (userId: string): Promise<void> => {
  const user = await User.findById(userId);
  if (user) {
    user.isOnline = false;
    user.socketId = null;
    user.lastActive = new Date();
    await user.save();
  }

  await cacheDel(`user:${userId}:session`);
};

export const getCurrentUser = async (userId: string): Promise<IUser> => {
  const cacheKey = `user:${userId}:profile`;
  const cachedUser = await cacheGet<IUser>(cacheKey);

  if (cachedUser) {
    return cachedUser;
  }

  const user = await User.findById(userId).select('-password');

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  await cacheSet(cacheKey, user.toObject(), 300);

  return user;
};

export const updateUserProfile = async (
  userId: string,
  updates: Partial<Pick<IUser, 'username' | 'avatar' | 'email'>>
): Promise<IUser> => {
  const user = await User.findById(userId);

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  if (updates.username && updates.username !== user.username) {
    const existingUsername = await User.findOne({ username: updates.username });
    if (existingUsername) {
      throw ConflictError('该用户名已被使用');
    }
    user.username = updates.username;
  }

  if (updates.email && updates.email.toLowerCase() !== user.email) {
    const existingEmail = await User.findOne({ email: updates.email.toLowerCase() });
    if (existingEmail) {
      throw ConflictError('该邮箱已被注册');
    }
    user.email = updates.email.toLowerCase();
  }

  if (updates.avatar) {
    user.avatar = updates.avatar;
  }

  await user.save();
  await cacheDel(`user:${userId}:profile`);

  const userObj = user.toObject();
  delete (userObj as { password?: string }).password;

  return userObj as IUser;
};

export const changePassword = async (
  userId: string,
  oldPassword: string,
  newPassword: string
): Promise<void> => {
  const user = await User.findById(userId);

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  const isOldPasswordValid = await bcrypt.compare(oldPassword, user.password);

  if (!isOldPasswordValid) {
    throw BadRequestError('旧密码错误');
  }

  if (oldPassword === newPassword) {
    throw BadRequestError('新密码不能与旧密码相同');
  }

  user.password = await bcrypt.hash(newPassword, 12);
  await user.save();

  await cacheDel(`user:${userId}:session`);
};

export const getUserKnowledge = async (userId: string): Promise<Record<string, number>> => {
  const user = await User.findById(userId);
  if (!user) {
    throw NotFoundError('用户不存在');
  }
  return user.knowledge as unknown as Record<string, number>;
};

export const addUserKnowledge = async (
  userId: string,
  element: string,
  amount: number
): Promise<void> => {
  const user = await User.findById(userId);
  if (!user) {
    throw NotFoundError('用户不存在');
  }

  const currentKnowledge = (user.knowledge as unknown as Record<string, number>)[element] || 0;
  user.knowledge.set(element, currentKnowledge + amount);
  await user.save();
  await cacheDel(`user:${userId}:profile`);
};

export default {
  register,
  login,
  logout,
  getCurrentUser,
  updateUserProfile,
  changePassword,
  getUserKnowledge,
  addUserKnowledge,
};
